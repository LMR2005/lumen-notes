import { NextResponse } from "next/server";
import { generateJson, type GeminiPart } from "@/lib/ai/gemini";
import {
  buildShortNotePrompt,
  SHORT_NOTE_RESPONSE_SCHEMA,
  SHORT_NOTE_SYSTEM_INSTRUCTION,
  sanitizeShortNote,
  type GeneratedShortNote,
} from "@/lib/ai/short-note";
import {
  asAccent,
  asRecord,
  clean,
  findVisual,
  formatLectureDate,
  renderShortNoteImage,
  SHORT_NOTE_IMAGE_BUCKET,
  spansText,
} from "@/lib/poster-image";
import { createClient } from "@/lib/supabase/server";
import { TRIAL_LIMITS, UPGRADE_CONTACT_MESSAGE } from "@/lib/admin";
import type { Block, Span } from "@/lib/data";

type RouteContext = {
  params: Promise<{ noteId: string }>;
};

type ModuleRow = {
  id: string;
  code: string;
  title: string;
  accent: string;
};

type SectionCitationRow = { book_id: string; page: string };
type SectionRow = {
  heading: string;
  position: number;
  blocks: unknown;
  note_section_citations: SectionCitationRow[] | null;
};
type ShortNoteRow = {
  overview: unknown;
  key_points: unknown;
  at_a_glance: unknown;
  terms: unknown;
  image_path: string | null;
  image_name: string | null;
};
type NoteRow = {
  id: string;
  module_id: string;
  title: string;
  subtitle: string | null;
  lecture_date: string;
  created_at: string;
  input_summary: string | null;
  summary_provided: boolean | null;
  modules: ModuleRow | ModuleRow[] | null;
  note_sections: SectionRow[] | null;
  short_notes: ShortNoteRow | ShortNoteRow[] | null;
};

type BookRow = { id: string; title: string; author: string | null };

type StoredNote = {
  module: ModuleRow;
  title: string;
  subtitle: string;
  lectureDate: string;
  createdAt: string;
  inputSummary: string;
  summaryProvided: boolean;
  sections: Array<{
    heading: string;
    blocks: Block[];
    citations: Array<{ bookId: string; page: string }>;
  }>;
};

function normalizeOne<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function buildImageName(moduleCode: string, title: string) {
  const slug = `${moduleCode}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return `${slug || "lumen-short-note"}.png`;
}

function asStoredNote(row: NoteRow): StoredNote {
  const moduleRecord = normalizeOne(row.modules);
  if (!moduleRecord) {
    throw new Error("Module not found.");
  }
  return {
    module: moduleRecord,
    title: row.title,
    subtitle: row.subtitle ?? "",
    lectureDate: row.lecture_date,
    createdAt: row.created_at,
    inputSummary: row.input_summary ?? "",
    summaryProvided: Boolean(row.summary_provided),
    sections: [...(row.note_sections ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((section) => ({
        heading: section.heading,
        blocks: (section.blocks ?? []) as Block[],
        citations: (section.note_section_citations ?? []).map((citation) => ({
          bookId: citation.book_id,
          page: citation.page,
        })),
      })),
  };
}

function sectionsPlainText(sections: StoredNote["sections"]) {
  return sections
    .map((section) => [section.heading, ...section.blocks.map((block) => {
      if (block.kind === "p") return spansText(block.spans);
      if (block.kind === "list") return block.items.map(spansText).join(" ");
      if (block.kind === "quote") return `${block.text} ${block.attribution}`;
      if (block.kind === "example") return [block.question, block.answer ?? "", block.solution ?? "", ...(block.steps ?? []).flatMap((s) => [s.text, s.equation ?? ""])].join(" ");
      if (block.kind === "practice") return block.question;
      if (block.kind === "chart") return [block.title, block.caption ?? "", ...block.labels, ...block.values.map(String)].join(" ");
      return [block.title, block.caption ?? "", ...block.steps.flatMap((s) => [s.label, s.detail ?? ""])].join(" ");
    })].join(" "))
    .join("\n\n");
}

async function getOwnedNote(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, noteId: string) {
  const { data, error: noteError } = await supabase
    .from("notes")
    .select(
      "id, module_id, title, subtitle, lecture_date, created_at, input_summary, summary_provided, modules!inner(id, code, title, accent), note_sections(heading, position, blocks, note_section_citations(book_id, page)), short_notes!short_notes_note_id_fkey(overview, key_points, at_a_glance, terms, image_path, image_name)"
    )
    .eq("id", noteId)
    .eq("user_id", userId)
    .maybeSingle();

  if (noteError) throw new Error(noteError.message);
  return (data as unknown as NoteRow | null) ?? null;
}

export async function POST(
  _request: Request,
  context: RouteContext
) {
  try {
    const { noteId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return error("Sign in to generate a short note.", 401);

    const note = await getOwnedNote(supabase, user.id, noteId);
    if (!note) return error("This note could not be found.", 404);

    // Trial plan limitation (allow regenerating the same note's short note).
    const { data: profile } = await supabase.from("profiles").select("plan").eq("id", user.id).maybeSingle();
    const plan = profile?.plan === "full" ? "full" : "trial";
    if (plan !== "full") {
      const { count, data: existingRows } = await supabase
        .from("short_notes")
        .select("note_id, notes!inner(user_id)", { count: "exact" })
        .eq("notes.user_id", user.id);
      const existingShort = normalizeOne(note.short_notes);
      const alreadyHasThis = Boolean(existingShort && ((Array.isArray(existingShort.overview) && existingShort.overview.length > 0) || (Array.isArray(existingShort.key_points) && existingShort.key_points.length > 0) || existingShort.image_path));
      if (!alreadyHasThis && (count ?? (existingRows ?? []).length) >= TRIAL_LIMITS.shortNotes) {
        return error(`Trial limit reached: you can generate only ${TRIAL_LIMITS.shortNotes} short note image. ${UPGRADE_CONTACT_MESSAGE}`, 403);
      }
    }

    const stored = asStoredNote(note);
    const fullNoteText = sectionsPlainText(stored.sections);
    if (!fullNoteText.trim()) {
      return error("This note has no content to turn into a short note yet.", 400);
    }

    const sourceIds = Array.from(
      new Set(stored.sections.flatMap((s) => s.citations.map((c) => c.bookId)).filter(Boolean))
    );
    let sources: Array<{ id: string; title: string; author?: string }> = [];
    if (sourceIds.length > 0) {
      const { data } = await supabase
        .from("refer_books")
        .select("id, title, author")
        .eq("module_id", note.module_id)
        .in("id", sourceIds);
      sources = ((data ?? []) as BookRow[]).map((book) => ({
        id: book.id,
        title: book.title,
        author: book.author ?? undefined,
      }));
    }

    const existingShort = normalizeOne(note.short_notes);
    let short: ReturnType<typeof sanitizeShortNote>;

    if (existingShort && Array.isArray(existingShort.overview) && Array.isArray(existingShort.key_points) && (existingShort.overview.length > 0 || existingShort.key_points.length > 0)) {
      // Regenerate image from stored content.
      short = {
        overview: (existingShort.overview ?? []) as Span[],
        keyPoints: (existingShort.key_points ?? []) as Span[][],
        atAGlance: (Array.isArray(existingShort.at_a_glance) ? existingShort.at_a_glance : [])
          .map((item) => {
            const record = asRecord(item);
            if (!record) return null;
            const label = clean(record.label, 80);
            const value = clean(record.value, 120);
            return label && value ? { label, value } : null;
          })
          .filter((v): v is { label: string; value: string } => v !== null)
          .slice(0, 4),
        terms: (Array.isArray(existingShort.terms) ? existingShort.terms : [])
          .map((item) => {
            const record = asRecord(item);
            if (!record) return null;
            const term = clean(record.term, 120);
            const definition = clean(record.definition, 220);
            return term && definition ? { term, definition } : null;
          })
          .filter((v): v is { term: string; definition: string } => v !== null)
          .slice(0, 4),
      };
    } else {
      const prompt = buildShortNotePrompt({
        module: { code: stored.module.code, title: stored.module.title },
        title: stored.title,
        subtitle: stored.subtitle || `${formatLectureDate(stored.lectureDate)} lecture`,
        lectureDate: formatLectureDate(stored.lectureDate),
        sections: stored.sections.map((section) => ({
          heading: section.heading,
          blocks: section.blocks,
        })),
      });
      const parts: GeminiPart[] = prompt;
      const generated = await generateJson<GeneratedShortNote>({
        system: SHORT_NOTE_SYSTEM_INSTRUCTION,
        parts,
        schema: SHORT_NOTE_RESPONSE_SCHEMA,
        maxOutputTokens: 2048,
        timeoutMs: 60_000,
      });
      short = sanitizeShortNote(generated);
    }

    const allBlocks = stored.sections.flatMap((section) => section.blocks);
    const renderData = {
      module: {
        code: stored.module.code,
        title: stored.module.title,
        accent: asAccent(stored.module.accent),
      },
      title: stored.title,
      subtitle: stored.subtitle || `${formatLectureDate(stored.lectureDate)} lecture`,
      lectureDate: formatLectureDate(stored.lectureDate),
      readMinutes: Math.max(3, Math.round(fullNoteText.split(/\s+/).length / 200)),
      overview: spansText(short.overview),
      keyPoints: short.keyPoints.map(spansText).filter(Boolean).slice(0, 6),
      atAGlance: short.atAGlance,
      terms: short.terms,
      sections: stored.sections.map((section) => ({
        title: section.heading,
        weight: section.blocks.length,
      })),
      sources: sources.map((source) => ({
        title: source.title,
        authors: source.author ?? "",
        pages: [] as string[],
      })),
      workedExampleCount: allBlocks.filter((block) => block.kind === "example").length,
      practiceCount: allBlocks.filter((block) => block.kind === "practice").length,
      visual: findVisual(allBlocks),
    };

    const { bytes, artSource } = await renderShortNoteImage(renderData);

    const imagePath = `${user.id}/short-notes/${noteId}.png`;
    const imageName = buildImageName(stored.module.code, stored.title);
    const { error: uploadError } = await supabase.storage
      .from(SHORT_NOTE_IMAGE_BUCKET)
      .upload(imagePath, bytes, {
        contentType: "image/png",
        upsert: true,
        cacheControl: "3600",
      });
    if (uploadError) throw new Error(uploadError.message);

    const { error: upsertError } = await supabase.from("short_notes").upsert(
      {
        note_id: noteId,
        overview: short.overview,
        key_points: short.keyPoints,
        at_a_glance: short.atAGlance,
        terms: short.terms,
        image_path: imagePath,
        image_name: imageName,
        image_bytes: bytes.byteLength,
        image_generated_at: new Date().toISOString(),
      },
      { onConflict: "note_id" }
    );
    if (upsertError) throw new Error(upsertError.message);

    const { data: signed } = await supabase.storage
      .from(SHORT_NOTE_IMAGE_BUCKET)
      .createSignedUrl(imagePath, 60 * 60, { download: imageName });

    return NextResponse.json({
      ok: true,
      imageUrl: signed?.signedUrl ?? null,
      imageName,
      artSource,
      bytes: bytes.byteLength,
      shortNote: short,
    });
  } catch (caught) {
    console.error("[lumen] short note image error:", caught);
    const raw =
      caught instanceof Error ? caught.message : "Lumen could not generate the short note image.";
    const message = /does not exist|schema cache|combined_short_notes|image_path/i.test(raw)
      ? "Short note images are not available right now. Please try again shortly."
      : raw;
    const status = /not found/i.test(raw) ? 404 : /sign in/i.test(raw) ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  _request: Request,
  context: RouteContext
) {
  try {
    const { noteId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return error("Sign in to delete a short note.", 401);

    const note = await getOwnedNote(supabase, user.id, noteId);
    if (!note) return error("This note could not be found.", 404);

    const short = normalizeOne(note.short_notes);
    if (short?.image_path) {
      await supabase.storage.from(SHORT_NOTE_IMAGE_BUCKET).remove([short.image_path]);
    }

    const { error: deleteError } = await supabase
      .from("short_notes")
      .delete()
      .eq("note_id", noteId);
    if (deleteError) throw new Error(deleteError.message);

    return NextResponse.json({ ok: true });
  } catch (caught) {
    console.error("[lumen] short note delete error:", caught);
    const message = caught instanceof Error ? caught.message : "Could not delete the short note.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
