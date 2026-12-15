import { NextResponse } from "next/server";
import { generateJson, type GeminiPart } from "@/lib/ai/gemini";
import {
  buildLinkedPartsShortNotePrompt,
  LINKED_PARTS_SHORT_NOTE_SYSTEM_INSTRUCTION,
  sanitizeLinkedPartsShortNote,
  sanitizeShortNote,
  SHORT_NOTE_RESPONSE_SCHEMA,
  SHORT_NOTE_SYSTEM_INSTRUCTION,
  buildShortNotePrompt,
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
  part_group_id?: string | null;
  part_number?: number | null;
  part_count?: number | null;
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

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

function normalizeOne<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function noteSelect(withParts: boolean) {
  const base = "id, module_id, title, subtitle, lecture_date, created_at, input_summary, summary_provided, modules!inner(id, code, title, accent), note_sections(heading, position, blocks, note_section_citations(book_id, page)), short_notes!short_notes_note_id_fkey(overview, key_points, at_a_glance, terms, image_path, image_name)";
  return withParts
    ? `${base}, part_group_id, part_number, part_count`
    : base;
}

function hasShortContent(row: ShortNoteRow | null) {
  return Boolean(
    row &&
      ((Array.isArray(row.overview) && row.overview.length > 0) ||
        (Array.isArray(row.key_points) && row.key_points.length > 0) ||
        row.image_path)
  );
}

function findSavedShort(rows: NoteRow[]) {
  for (const row of rows) {
    const short = normalizeOne(row.short_notes);
    if (hasShortContent(short) && short) {
      return { note: row, short };
    }
  }
  return null;
}

function baseTitle(title: string) {
  return title.replace(/\s*\(Part \d+ of \d+\)\s*$/i, "").trim();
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
    .map((section) =>
      [
        section.heading,
        ...section.blocks.map((block) => {
          if (block.kind === "p") return spansText(block.spans);
          if (block.kind === "list") return block.items.map(spansText).join(" ");
          if (block.kind === "quote")
            return `${block.text} ${block.attribution}`;
          if (block.kind === "example")
            return [
              block.question,
              block.answer ?? "",
              block.solution ?? "",
              ...(block.steps ?? []).flatMap((s) => [
                s.text,
                s.equation ?? "",
              ]),
            ].join(" ");
          if (block.kind === "practice") return block.question;
          if (block.kind === "chart")
            return [
              block.title,
              block.caption ?? "",
              ...block.labels,
              ...block.values.map(String),
            ].join(" ");
          return [
            block.title,
            block.caption ?? "",
            ...block.steps.flatMap((s) => [s.label, s.detail ?? ""]),
          ].join(" ");
        }),
      ].join(" ")
    )
    .join("\n\n");
}

async function getOwnedNote(
  supabase: SupabaseClient,
  userId: string,
  noteId: string
) {
  let { data, error: noteError } = await supabase
    .from("notes")
    .select(noteSelect(true))
    .eq("id", noteId)
    .eq("user_id", userId)
    .maybeSingle();

  if (noteError) {
    // Pre-migration databases do not have the linked-part columns yet.
    ({ data, error: noteError } = await supabase
      .from("notes")
      .select(noteSelect(false))
      .eq("id", noteId)
      .eq("user_id", userId)
      .maybeSingle());
  }

  if (noteError) throw new Error(noteError.message);
  return (data as unknown as NoteRow | null) ?? null;
}

/** Every full note generated from the same oversized lecture, in part order. */
async function getGroupNotes(
  supabase: SupabaseClient,
  userId: string,
  moduleId: string,
  partGroupId: string
) {
  const { data, error: groupError } = await supabase
    .from("notes")
    .select(noteSelect(true))
    .eq("user_id", userId)
    .eq("module_id", moduleId)
    .eq("part_group_id", partGroupId)
    .order("part_number", { ascending: true });

  if (groupError) throw new Error(groupError.message);
  return (data ?? []) as unknown as NoteRow[];
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { noteId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return error("Sign in to generate a short note.", 401);

    const note = await getOwnedNote(supabase, user.id, noteId);
    if (!note) return error("This note could not be found.", 404);

    const linkedRows =
      note.part_group_id && (note.part_count ?? 1) > 1
        ? await getGroupNotes(
            supabase,
            user.id,
            note.module_id,
            note.part_group_id
          )
        : [note];
    const rows = linkedRows.length > 0 ? linkedRows : [note];
    const linkedNotes = rows.map(asStoredNote);
    const primaryRow = rows[0] ?? note;
    const primary = linkedNotes[0] ?? asStoredNote(note);
    const isLinked = rows.length > 1;
    const targetNoteId = primaryRow.id;
    const savedShort = findSavedShort(rows);

    // Trial plan limitation (allow regenerating the same group's short note).
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan")
      .eq("id", user.id)
      .maybeSingle();
    const plan = profile?.plan === "full" ? "full" : "trial";
    if (plan !== "full") {
      const { count, data: existingRows } = await supabase
        .from("short_notes")
        .select("note_id, notes!inner(user_id)", { count: "exact" })
        .eq("notes.user_id", user.id);
      if (!savedShort && (count ?? (existingRows ?? []).length) >= TRIAL_LIMITS.shortNotes) {
        return error(
          `Trial limit reached: you can generate only ${TRIAL_LIMITS.shortNotes} short note image. ${UPGRADE_CONTACT_MESSAGE}`,
          403
        );
      }
    }

    const allSections = linkedNotes.flatMap((item) => item.sections);
    const fullNoteText = sectionsPlainText(allSections);
    if (!fullNoteText.trim()) {
      return error("This note has no content to turn into a short note yet.", 400);
    }

    const sourceIds = Array.from(
      new Set(
        allSections
          .flatMap((section) => section.citations.map((item) => item.bookId))
          .filter(Boolean)
      )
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

    const existingShort = savedShort?.short ?? normalizeOne(note.short_notes);
    let short: ReturnType<typeof sanitizeShortNote>;

    if (
      hasShortContent(existingShort) &&
      existingShort &&
      (!isLinked || Boolean(existingShort.image_path))
    ) {
      // Regenerate the PNG from stored brief content. A linked group that has
      // brief content but no image is rebuilt from all parts instead.
      short = {
        overview: (existingShort.overview ?? []) as Span[],
        keyPoints: (existingShort.key_points ?? []) as Span[][],
        atAGlance: (Array.isArray(existingShort.at_a_glance)
          ? existingShort.at_a_glance
          : []
        )
          .map((item) => {
            const record = asRecord(item);
            if (!record) return null;
            const label = clean(record.label, 80);
            const value = clean(record.value, 120);
            return label && value ? { label, value } : null;
          })
          .filter((value): value is { label: string; value: string } =>
            value !== null
          )
          .slice(0, 5),
        terms: (Array.isArray(existingShort.terms) ? existingShort.terms : [])
          .map((item) => {
            const record = asRecord(item);
            if (!record) return null;
            const term = clean(record.term, 120);
            const definition = clean(record.definition, 220);
            return term && definition ? { term, definition } : null;
          })
          .filter((value): value is { term: string; definition: string } =>
            value !== null
          )
          .slice(0, 5),
      };
    } else if (isLinked) {
      const prompt = buildLinkedPartsShortNotePrompt({
        module: { code: primary.module.code, title: primary.module.title },
        title: baseTitle(primary.title),
        lectureDate: formatLectureDate(primary.lectureDate),
        parts: linkedNotes.map((part, index) => ({
          partNumber: rows[index]?.part_number ?? index + 1,
          partCount: rows.length,
          title: part.title,
          sections: part.sections.map((section) => ({
            heading: section.heading,
            blocks: section.blocks,
          })),
        })),
      });
      const parts: GeminiPart[] = prompt;
      const generated = await generateJson<GeneratedShortNote>({
        system: LINKED_PARTS_SHORT_NOTE_SYSTEM_INSTRUCTION,
        parts,
        schema: SHORT_NOTE_RESPONSE_SCHEMA,
        maxOutputTokens: 2048,
        timeoutMs: 60_000,
      });
      short = sanitizeLinkedPartsShortNote(generated, {
        maxKeyPoints: 6,
        maxAtAGlance: 5,
        maxTerms: 5,
        overviewChars: 800,
      });
    } else {
      const prompt = buildShortNotePrompt({
        module: { code: primary.module.code, title: primary.module.title },
        title: primary.title,
        subtitle:
          primary.subtitle || `${formatLectureDate(primary.lectureDate)} lecture`,
        lectureDate: formatLectureDate(primary.lectureDate),
        sections: primary.sections.map((section) => ({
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

    const allBlocks = allSections.flatMap((section) => section.blocks);
    const displayTitle = isLinked
      ? baseTitle(primary.title)
      : primary.title;
    const displaySubtitle = isLinked
      ? `All ${rows.length} linked parts · ${formatLectureDate(primary.lectureDate)}`
      : primary.subtitle || `${formatLectureDate(primary.lectureDate)} lecture`;
    const renderData = {
      module: {
        code: primary.module.code,
        title: primary.module.title,
        accent: asAccent(primary.module.accent),
      },
      title: displayTitle,
      subtitle: displaySubtitle,
      lectureDate: formatLectureDate(primary.lectureDate),
      readMinutes: Math.max(3, Math.round(fullNoteText.split(/\s+/).length / 200)),
      overview: spansText(short.overview),
      keyPoints: short.keyPoints.map(spansText).filter(Boolean).slice(0, 6),
      atAGlance: short.atAGlance,
      terms: short.terms,
      sections: linkedNotes.flatMap((part) =>
        part.sections.map((section) => ({
          title: section.heading,
          weight: section.blocks.length,
        }))
      ),
      sources: sources.map((source) => ({
        title: source.title,
        authors: source.author ?? "",
        pages: [] as string[],
      })),
      workedExampleCount: allBlocks.filter((block) => block.kind === "example")
        .length,
      practiceCount: allBlocks.filter((block) => block.kind === "practice")
        .length,
      visual: findVisual(allBlocks),
    };

    const { bytes, artSource } = await renderShortNoteImage(renderData);

    // Linked parts share one image. Store it on part 1 so every part can load
    // it and only one short-note row is used.
    const imagePath = `${user.id}/short-notes/${targetNoteId}.png`;
    const imageName = buildImageName(primary.module.code, displayTitle);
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
        note_id: targetNoteId,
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
      caught instanceof Error
        ? caught.message
        : "Lumen could not generate the short note image.";
    const message = /does not exist|schema cache|combined_short_notes|image_path/i.test(
      raw
    )
      ? "Short note images are not available right now. Please try again shortly."
      : raw;
    const status = /not found/i.test(raw)
      ? 404
      : /sign in/i.test(raw)
        ? 401
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { noteId } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return error("Sign in to delete a short note.", 401);

    const note = await getOwnedNote(supabase, user.id, noteId);
    if (!note) return error("This note could not be found.", 404);

    const rows =
      note.part_group_id && (note.part_count ?? 1) > 1
        ? await getGroupNotes(
            supabase,
            user.id,
            note.module_id,
            note.part_group_id
          )
        : [note];
    const savedShort = findSavedShort(rows.length > 0 ? rows : [note]);
    const short = savedShort?.short ?? normalizeOne(note.short_notes);

    if (short?.image_path) {
      await supabase.storage
        .from(SHORT_NOTE_IMAGE_BUCKET)
        .remove([short.image_path]);
    }

    const { error: deleteError } = await supabase
      .from("short_notes")
      .delete()
      .eq("note_id", savedShort?.note.id ?? noteId);
    if (deleteError) throw new Error(deleteError.message);

    return NextResponse.json({ ok: true });
  } catch (caught) {
    console.error("[lumen] short note delete error:", caught);
    const message =
      caught instanceof Error ? caught.message : "Could not delete the short note.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
