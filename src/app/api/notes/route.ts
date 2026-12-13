import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/queries";
import { TRIAL_LIMITS, UPGRADE_CONTACT_MESSAGE } from "@/lib/admin";
import { AiNotConfiguredError, AiRequestError, generateJson } from "@/lib/ai/gemini";
import { selectExcerpts, type ExcerptBook } from "@/lib/ai/grounding";
import { extractPptxText } from "@/lib/ai/slides";
import {
  buildNotePrompt,
  NOTE_RESPONSE_SCHEMA,
  NOTE_SYSTEM_INSTRUCTION,
  sanitizeGeneratedNote,
  type GeneratedNote,
} from "@/lib/ai/note-prompt";

export const maxDuration = 120;

const MAX_SUMMARY_CHARS = 20_000;
const MAX_BOOKS = 8;
const MAX_SLIDES_BYTES = 30 * 1024 * 1024;
const MAX_INLINE_PDF_BYTES = 12 * 1024 * 1024;
const MAX_BOOK_TEXT_BYTES = 20 * 1024 * 1024;
const EXCERPT_BUDGET = 90_000;

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

type BookRow = {
  id: string;
  title: string;
  authors: string | null;
  edition: string | null;
  year: number | null;
  text_path: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function readString(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function readDate(value: unknown) {
  const candidate = readString(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return null;

  const parsed = new Date(`${candidate}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : candidate;
}

function fail(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

function pageStart(value: string) {
  const first = Number(value.split("-")[0]);
  return Number.isFinite(first) ? first : 0;
}

export async function POST(request: Request) {
  let user;

  try {
    user = await getCurrentUser();
  } catch {
    return fail(500, "Lumen could not read your session. Refresh the page and try again.");
  }

  if (!user) {
    return fail(401, "Sign in again before generating a note.");
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return fail(
      503,
      "AI note generation is not configured yet. Add GEMINI_API_KEY to .env.local, then restart the dev server."
    );
  }

  const supabase = await createClient();
  let createdNoteId: string | null = null;

  // Trial plan limitation (DB trigger enforces when migration is applied; this gives a friendly message).
  if (user.plan !== "full") {
    const { count } = await supabase
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) >= TRIAL_LIMITS.notes) {
      return fail(
        403,
        `Trial limit reached: you can generate only ${TRIAL_LIMITS.notes} full note. ${UPGRADE_CONTACT_MESSAGE}`
      );
    }
  }

  try {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      throw new ApiError(400, "Invalid request.");
    }

    const body = asRecord(payload);
    if (!body) throw new ApiError(400, "Invalid request.");

    const moduleId = readString(body.moduleId, 64);
    if (!moduleId) throw new ApiError(400, "Choose a module first.");

    const lectureTitle = readString(body.title, 160);
    const rawSummary = typeof body.summary === "string" ? body.summary : "";
    if (rawSummary.length > MAX_SUMMARY_CHARS) {
      throw new ApiError(
        413,
        `The lecture summary is too long. Keep it under ${MAX_SUMMARY_CHARS.toLocaleString()} characters.`
      );
    }
    const summary = rawSummary.trim();
    const lectureDate = readDate(body.date) ?? new Date().toISOString().slice(0, 10);

    const bookIds = Array.isArray(body.bookIds)
      ? Array.from(
          new Set(
            body.bookIds.filter(
              (id): id is string => typeof id === "string" && id.length > 0
            )
          )
        ).slice(0, MAX_BOOKS)
      : [];

    if (bookIds.length === 0) {
      throw new ApiError(400, "Select at least one reference book.");
    }

    const slidesPath = readString(body.slidesPath, 500);
    const slidesName = readString(body.slidesName, 200) || "Lecture slides";

    if (slidesPath) {
      if (
        !slidesPath.startsWith(`${user.id}/`) ||
        slidesPath.includes("..")
      ) {
        throw new ApiError(400, "The lecture slides could not be verified.");
      }
    }

    if (!summary && !slidesPath) {
      throw new ApiError(400, "Add a lecture summary or lecture slides first.");
    }

    const { data: moduleRow, error: moduleError } = await supabase
      .from("modules")
      .select("id, code, title, semester")
      .eq("id", moduleId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string; code: string; title: string; semester: number }>();

    if (moduleError) {
      throw new ApiError(500, "Lumen could not load this module.");
    }
    if (!moduleRow) {
      throw new ApiError(404, "That module was not found.");
    }

    const { data: bookRows, error: booksError } = await supabase
      .from("refer_books")
      .select("id, title, authors, edition, year, text_path")
      .eq("module_id", moduleId)
      .in("id", bookIds);

    if (booksError) {
      throw new ApiError(500, "Lumen could not load the selected books.");
    }

    const rows = (bookRows ?? []) as BookRow[];
    const readableRows = rows.filter((row) => Boolean(row.text_path));

    if (rows.length === 0) {
      throw new ApiError(400, "Choose at least one book from this module.");
    }
    if (readableRows.length === 0) {
      throw new ApiError(
        400,
        "None of the selected books have readable text. Re-add a book as a PDF so Lumen can read it."
      );
    }

    let slidesText = "";
    let slidesAsPdf = false;
    let slidePdfPart: { inlineData: { mimeType: string; data: string } } | null =
      null;

    if (slidesPath) {
      const { data: slideFile, error: slideError } = await supabase.storage
        .from("lecture-slides")
        .download(slidesPath);

      if (slideError || !slideFile) {
        throw new ApiError(
          400,
          "Lumen could not read the lecture slides. Upload them again and retry."
        );
      }
      if (slideFile.size > MAX_SLIDES_BYTES) {
        throw new ApiError(
          413,
          "The lecture slides are too large. Export a smaller PDF or PPTX."
        );
      }

      const extension = slidesName.toLowerCase().split(".").pop() ?? "";
      const isPdf =
        extension === "pdf" || slideFile.type === "application/pdf";

      if (isPdf) {
        if (slideFile.size > MAX_INLINE_PDF_BYTES) {
          throw new ApiError(
            413,
            "This slide PDF is too large for the AI request. Export a smaller PDF (under 12 MB) and try again."
          );
        }

        const bytes = Buffer.from(await slideFile.arrayBuffer());
        slidePdfPart = {
          inlineData: {
            mimeType: "application/pdf",
            data: bytes.toString("base64"),
          },
        };
        slidesAsPdf = true;
      } else if (extension === "pptx") {
        try {
          slidesText = extractPptxText(
            new Uint8Array(await slideFile.arrayBuffer())
          );
        } catch (error) {
          throw new ApiError(
            400,
            error instanceof Error
              ? error.message
              : "The slide deck could not be read."
          );
        }
      } else if (extension === "ppt") {
        throw new ApiError(
          400,
          "Legacy .ppt slides are not supported. Export the deck as PDF or PPTX and try again."
        );
      } else {
        throw new ApiError(400, "Lecture slides must be a PDF or PPTX file.");
      }
    }

    const excerptBooks: ExcerptBook[] = [];

    for (const row of readableRows) {
      if (!row.text_path) continue;

      const { data: textFile, error: textError } = await supabase.storage
        .from("reference-books")
        .download(row.text_path);

      if (textError || !textFile) {
        throw new ApiError(
          502,
          `Lumen could not read “${row.title}” from storage. Try again in a moment.`
        );
      }
      if (textFile.size > MAX_BOOK_TEXT_BYTES) {
        throw new ApiError(413, `“${row.title}” is too large for note generation.`);
      }

      const text = await textFile.text();
      if (text.trim().length < 200) {
        throw new ApiError(
          400,
          `“${row.title}” does not contain enough readable text. Re-add it as a PDF.`
        );
      }

      excerptBooks.push({
        id: row.id,
        title: row.title,
        authors: row.authors ?? "",
        edition: row.edition ?? "",
        year: row.year ?? 0,
        text,
      });
    }

    const query = [moduleRow.title, lectureTitle, summary, slidesText]
      .filter(Boolean)
      .join("\n");
    const excerpts = selectExcerpts(excerptBooks, query, EXCERPT_BUDGET);

    if (excerpts.length === 0) {
      throw new ApiError(
        400,
        "Lumen found no readable passages in the selected books. Re-add a book as a PDF."
      );
    }

    const promptParts = buildNotePrompt({
      module: moduleRow,
      lectureTitle,
      lectureDate,
      summary,
      slidesName: slidesPath ? slidesName : undefined,
      slidesText,
      slidesAsPdf,
      excerpts,
    });

    const generated = await generateJson<GeneratedNote>({
      system: NOTE_SYSTEM_INSTRUCTION,
      parts: slidePdfPart ? [slidePdfPart, ...promptParts] : promptParts,
      schema: NOTE_RESPONSE_SCHEMA,
      maxOutputTokens: 16384,
    });

    const allowedPages = new Map(
      excerpts.map((excerpt) => [
        excerpt.bookId,
        new Set(excerpt.pagesUsed.map(Number)),
      ])
    );
    const clean = sanitizeGeneratedNote(generated, allowedPages);

    if (clean.sections.length === 0) {
      throw new ApiError(
        502,
        "The AI returned an empty note. Please try generating it again."
      );
    }

    const noteTitle =
      clean.title || lectureTitle || `Lecture note — ${lectureDate}`;
    const noteSubtitle =
      clean.subtitle ||
      "A full note built from the lecture input and this module's reference books.";

    const { data: noteRow, error: noteError } = await supabase
      .from("notes")
      .insert({
        module_id: moduleId,
        user_id: user.id,
        title: noteTitle,
        subtitle: noteSubtitle,
        lecture_date: lectureDate,
        read_minutes: clean.readMinutes,
        slides_path: slidesPath || null,
        slides_name: slidesPath ? slidesName : null,
        summary_provided: summary.length > 0,
        input_summary: summary || null,
        status: "ready",
      })
      .select("id")
      .single<{ id: string }>();

    if (noteError || !noteRow) {
      console.error(`[lumen] note insert failed: ${noteError?.message ?? "no row"}`);
      throw new ApiError(500, "Lumen could not save the note. Please try again.");
    }

    createdNoteId = noteRow.id;

    const { data: sectionRows, error: sectionError } = await supabase
      .from("note_sections")
      .insert(
        clean.sections.map((section, index) => ({
          note_id: noteRow.id,
          position: index,
          heading: section.heading,
          blocks: section.blocks,
        }))
      )
      .select("id, position");

    if (sectionError) {
      console.error(`[lumen] section insert failed: ${sectionError.message}`);
      throw new ApiError(500, "Lumen could not save the note sections.");
    }

    const sectionIdByPosition = new Map<number, string>();
    for (const row of (sectionRows ?? []) as { id: string; position: number }[]) {
      sectionIdByPosition.set(row.position, row.id);
    }

    const citationRows = clean.sections.flatMap((section, index) => {
      const sectionId = sectionIdByPosition.get(index);
      if (!sectionId) return [];
      return section.citations.map((citation) => ({
        section_id: sectionId,
        book_id: citation.bookId,
        page: citation.page,
      }));
    });

    if (citationRows.length > 0) {
      const { error: citationError } = await supabase
        .from("note_section_citations")
        .insert(citationRows);

      if (citationError) {
        console.error(`[lumen] citation insert failed: ${citationError.message}`);
        throw new ApiError(500, "Lumen could not save the note citations.");
      }
    }

    const pagesByBook = new Map<string, Set<string>>();
    for (const excerpt of excerpts) {
      pagesByBook.set(excerpt.bookId, new Set());
    }
    for (const source of clean.sources) {
      const pages = pagesByBook.get(source.bookId) ?? new Set<string>();
      for (const page of source.pages) pages.add(page);
      pagesByBook.set(source.bookId, pages);
    }

    const sourceRows = Array.from(pagesByBook.entries()).map(
      ([bookId, pages]) => ({
        note_id: noteRow.id,
        book_id: bookId,
        pages: Array.from(pages).sort((a, b) => pageStart(a) - pageStart(b)),
      })
    );

    if (sourceRows.length > 0) {
      const { error: sourceError } = await supabase
        .from("note_sources")
        .insert(sourceRows);

      if (sourceError) {
        console.error(`[lumen] source insert failed: ${sourceError.message}`);
        throw new ApiError(500, "Lumen could not save the note sources.");
      }
    }

    return NextResponse.json({ noteId: noteRow.id });
  } catch (error) {
    if (createdNoteId) {
      await supabase.from("notes").delete().eq("id", createdNoteId);
    }

    if (error instanceof ApiError) {
      return fail(error.status, error.message);
    }
    if (error instanceof AiNotConfiguredError) {
      return fail(503, error.message);
    }
    if (error instanceof AiRequestError) {
      return fail(error.status, error.message);
    }

    console.error("[lumen] note generation failed:", error);
    return fail(
      500,
      "Lumen could not generate this note. Please try again in a moment."
    );
  }
}
