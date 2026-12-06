import { NextResponse } from "next/server";
import { generateJson } from "@/lib/ai/gemini";
import {
  buildCombinedShortNotePrompt,
  COMBINED_SHORT_NOTE_RESPONSE_SCHEMA,
  SHORT_NOTE_SYSTEM_INSTRUCTION,
  sanitizeCombinedShortNote,
  type GeneratedCombinedShortNote,
} from "@/lib/ai/short-note";
import {
  asAccent,
  findVisual,
  formatLectureDate,
  formatShortDate,
  renderShortNoteImage,
  SHORT_NOTE_IMAGE_BUCKET,
  spansText,
} from "@/lib/poster-image";
import { createClient } from "@/lib/supabase/server";
import type { Block } from "@/lib/data";

type RouteContext = { params: Promise<{ moduleId: string }> };

type ModuleRow = { id: string; code: string; title: string; accent: string };
type SectionRow = { heading: string; position: number; blocks: unknown };
type NoteRow = {
  id: string;
  module_id: string;
  title: string;
  subtitle: string | null;
  lecture_date: string;
  created_at: string;
  note_sections: SectionRow[] | null;
};

function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function buildImageName(moduleCode: string, id: string) {
  const stamp = new Date().toISOString().slice(0, 10);
  const slug = moduleCode.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${slug || "lumen"}-combined-${stamp}-${id.slice(0, 6)}.png`;
}

function sectionText(sections: Array<{ heading: string; blocks: Block[] }>) {
  return sections
    .map((section) => {
      const parts = section.blocks.map((block) => {
        if (block.kind === "p") return spansText(block.spans);
        if (block.kind === "list") return block.items.map(spansText).join(" ");
        if (block.kind === "quote") return `${block.text} ${block.attribution}`;
        if (block.kind === "example") return [block.question, block.answer ?? "", block.solution ?? "", ...(block.steps ?? []).flatMap((s) => [s.text, s.equation ?? ""])].join(" ");
        if (block.kind === "practice") return block.question;
        if (block.kind === "chart") return [block.title, block.caption ?? "", ...block.labels, ...block.values.map(String)].join(" ");
        return [block.title, block.caption ?? "", ...block.steps.flatMap((s) => [s.label, s.detail ?? ""])].join(" ");
      });
      return `${section.heading}\n${parts.filter(Boolean).join("\n")}`;
    })
    .join("\n\n");
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { moduleId } = await context.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return error("Sign in to view combined notes.", 401);

    const { data, error: listError } = await supabase
      .from("combined_short_notes")
      .select("id, module_id, title, note_ids, lectures, image_path, image_name, created_at")
      .eq("user_id", user.id)
      .eq("module_id", moduleId)
      .order("created_at", { ascending: false });
    if (listError) throw new Error(listError.message);

    const rows = (data ?? []) as Array<{
      id: string; module_id: string; title: string; note_ids: string[] | null; lectures: unknown; image_path: string; image_name: string; created_at: string;
    }>;

    const items = [];
    for (const row of rows) {
      const { data: signed } = await supabase.storage
        .from(SHORT_NOTE_IMAGE_BUCKET)
        .createSignedUrl(row.image_path, 60 * 60, { download: row.image_name });
      if (!signed?.signedUrl) continue;
      items.push({
        id: row.id,
        moduleId: row.module_id,
        title: row.title,
        noteIds: Array.isArray(row.note_ids) ? row.note_ids : [],
        lectureCount: Array.isArray(row.lectures) ? row.lectures.length : 0,
        imageUrl: signed.signedUrl,
        imageName: row.image_name,
        createdAt: row.created_at,
      });
    }

    return NextResponse.json({ ok: true, items });
  } catch (caught) {
    console.error("[lumen] combined list error:", caught);
    return NextResponse.json({ error: caught instanceof Error ? caught.message : "Could not load combined notes." }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { moduleId } = await context.params;
    const body = (await request.json().catch(() => null)) as { noteIds?: unknown } | null;
    const noteIds = Array.isArray(body?.noteIds)
      ? [...new Set(body!.noteIds.filter((v): v is string => typeof v === "string" && v.length > 0))]
      : [];

    if (noteIds.length < 2) return error("Choose at least two notes to combine.");
    if (noteIds.length > 8) return error("You can combine up to 8 notes at a time.");

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return error("Sign in to combine notes.", 401);

    const { data: moduleData, error: moduleError } = await supabase
      .from("modules")
      .select("id, code, title, accent")
      .eq("id", moduleId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (moduleError) throw new Error(moduleError.message);
    const moduleRecord = moduleData as ModuleRow | null;
    if (!moduleRecord) return error("This module could not be found.", 404);

    const { data: notesData, error: notesError } = await supabase
      .from("notes")
      .select("id, module_id, title, subtitle, lecture_date, created_at, note_sections(heading, position, blocks)")
      .eq("module_id", moduleId)
      .eq("user_id", user.id)
      .in("id", noteIds);
    if (notesError) throw new Error(notesError.message);

    const rows = ((notesData ?? []) as unknown as NoteRow[]).filter((r) => noteIds.includes(r.id));
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = noteIds.map((id) => byId.get(id)).filter((r): r is NoteRow => Boolean(r));
    if (ordered.length < 2) return error("Choose at least two valid notes from this module.");

    const notes = ordered.map((row) => {
      const sections = [...(row.note_sections ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((section) => ({ heading: section.heading, blocks: (section.blocks ?? []) as Block[] }));
      return {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle ?? "",
        lectureDate: row.lecture_date,
        createdAt: row.created_at,
        sections,
        fullNoteText: sectionText(sections),
      };
    });

    const usable = notes.filter((n) => n.fullNoteText.trim().length > 0);
    if (usable.length < 2) return error("The selected notes need full note content before they can be combined.");

    const prompt = buildCombinedShortNotePrompt({
      module: { code: moduleRecord.code, title: moduleRecord.title },
      lectures: usable.map((n) => ({
        title: n.title,
        subtitle: n.subtitle || `${formatLectureDate(n.lectureDate)} lecture`,
        lectureDate: formatLectureDate(n.lectureDate),
        sections: n.sections,
      })),
    });

    const generated = await generateJson<GeneratedCombinedShortNote>({
      system: SHORT_NOTE_SYSTEM_INSTRUCTION,
      parts: prompt,
      schema: COMBINED_SHORT_NOTE_RESPONSE_SCHEMA,
      maxOutputTokens: 2300,
      timeoutMs: 75_000,
    });
    const short = sanitizeCombinedShortNote(generated);

    const allBlocks = usable.flatMap((n) => n.sections.flatMap((s) => s.blocks));
    const allSections = usable.flatMap((n) => n.sections.map((s) => ({ title: s.heading, weight: s.blocks.length })));

    const title = `${moduleRecord.code} · ${formatShortDate(usable[0].lectureDate)} – ${formatShortDate(usable[usable.length - 1].lectureDate)}`;
    const renderData = {
      module: {
        code: moduleRecord.code,
        title: moduleRecord.title,
        accent: asAccent(moduleRecord.accent),
      },
      title,
      subtitle: `${usable.length} lectures combined`,
      lectureDate: `${formatShortDate(usable[0].lectureDate)} - ${formatShortDate(usable[usable.length - 1].lectureDate)}`,
      readMinutes: Math.max(3, Math.round(usable.reduce((total, n) => total + n.fullNoteText.split(/\s+/).length, 0) / 200)),
      overview: spansText(short.overview),
      keyPoints: short.keyPoints.map(spansText).filter(Boolean).slice(0, 6),
      atAGlance: short.atAGlance,
      terms: short.terms,
      sections: allSections.slice(0, 8),
      sources: usable.map((n) => ({
        title: n.title,
        authors: formatShortDate(n.lectureDate),
        pages: [] as string[],
      })),
      workedExampleCount: allBlocks.filter((block) => block.kind === "example").length,
      practiceCount: allBlocks.filter((block) => block.kind === "practice").length,
      visual: findVisual(allBlocks),
    };

    const id = crypto.randomUUID();
    const { bytes, artSource } = await renderShortNoteImage(renderData);

    const imagePath = `${user.id}/combined-short-notes/${id}.png`;
    const imageName = buildImageName(moduleRecord.code, id);

    const { error: uploadError } = await supabase.storage
      .from(SHORT_NOTE_IMAGE_BUCKET)
      .upload(imagePath, bytes, { contentType: "image/png", upsert: false, cacheControl: "3600" });
    if (uploadError) throw new Error(uploadError.message);

    const { error: insertError } = await supabase.from("combined_short_notes").insert({
      id,
      user_id: user.id,
      module_id: moduleId,
      title,
      note_ids: usable.map((n) => n.id),
      lectures: usable.map((n) => ({ id: n.id, title: n.title, lectureDate: n.lectureDate })),
      overview: short.overview,
      key_points: short.keyPoints,
      at_a_glance: short.atAGlance,
      terms: short.terms,
      image_path: imagePath,
      image_name: imageName,
      image_bytes: bytes.byteLength,
    });
    if (insertError) {
      await supabase.storage.from(SHORT_NOTE_IMAGE_BUCKET).remove([imagePath]);
      throw new Error(insertError.message);
    }

    const { data: signed } = await supabase.storage
      .from(SHORT_NOTE_IMAGE_BUCKET)
      .createSignedUrl(imagePath, 60 * 60, { download: imageName });

    return NextResponse.json({
      ok: true,
      item: {
        id,
        moduleId,
        title,
        noteIds: usable.map((n) => n.id),
        lectureCount: usable.length,
        imageUrl: signed?.signedUrl ?? null,
        imageName,
        createdAt: new Date().toISOString(),
        artSource,
        bytes: bytes.byteLength,
      },
    });
  } catch (caught) {
    console.error("[lumen] combined short note error:", caught);
    const raw =
      caught instanceof Error ? caught.message : "Lumen could not combine these notes.";
    const message = /does not exist|schema cache|combined_short_notes|image_path/i.test(raw)
      ? "Combined short notes are not available right now. Please try again shortly."
      : raw;
    const status = /not found/i.test(raw) ? 404 : /sign in/i.test(raw) ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
