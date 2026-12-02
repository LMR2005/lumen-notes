import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatCalendarDate, formatDate, formatRelativeTime } from "@/lib/format";
import type {
  AccentName,
  AppUser,
  Block,
  Book,
  ModuleWithCounts,
  Note,
  NoteSummary,
} from "@/lib/data";

type CountRelation = { count: number }[] | null;

type ModuleRow = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  semester: number;
  accent: AccentName;
  next_session: string | null;
  updated_at: string;
  refer_books: CountRelation;
  notes: CountRelation;
};

type ProfileRow = {
  full_name: string | null;
  university: string | null;
  program: string | null;
  semester: number | null;
};

type BookRow = {
  id: string;
  module_id: string;
  title: string;
  authors: string | null;
  edition: string | null;
  year: number | null;
  pages: number | null;
  file_name: string | null;
  text_path: string | null;
  created_at: string;
};

type BookDetailRow = BookRow & {
  file_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  text_chars: number | null;
};

export type BookDetail = Book & {
  mimeType: string;
  sizeBytes: number;
  textChars: number;
  downloadUrl: string | null;
  downloadName: string;
  textPreview: string;
  textTruncated: boolean;
};

type NoteSourceRow = {
  book_id: string;
  pages: string[] | null;
};

type NoteSummaryRow = {
  id: string;
  module_id: string;
  title: string;
  subtitle: string | null;
  lecture_date: string;
  created_at: string;
  read_minutes: number | null;
  slides_name: string | null;
  summary_provided: boolean | null;
  note_sources: NoteSourceRow[] | null;
};

type SectionCitationRow = {
  book_id: string;
  page: string;
};

type NoteSectionRow = {
  id: string;
  position: number;
  heading: string;
  blocks: unknown;
  note_section_citations: SectionCitationRow[] | null;
};

type ShortNoteRow = {
  overview: unknown;
  key_points: unknown;
  at_a_glance: unknown;
  terms: unknown;
};

type NoteRow = NoteSummaryRow & {
  input_summary: string | null;
  short_notes: ShortNoteRow | ShortNoteRow[] | null;
  note_sections: NoteSectionRow[] | null;
};

function countFrom(relation: CountRelation) {
  if (!relation || relation.length === 0) return 0;
  return relation[0]?.count ?? 0;
}

function mapModule(row: ModuleRow): ModuleWithCounts {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description ?? "",
    semester: row.semester,
    accent: row.accent,
    nextSession: row.next_session?.trim() || "Not scheduled",
    updatedAt: formatRelativeTime(row.updated_at),
    bookCount: countFrom(row.refer_books),
    noteCount: countFrom(row.notes),
  };
}

function mapNoteSummary(row: NoteSummaryRow): NoteSummary {
  return {
    id: row.id,
    moduleId: row.module_id,
    title: row.title,
    subtitle: row.subtitle ?? "",
    lectureDate: formatCalendarDate(row.lecture_date),
    createdAt: formatRelativeTime(row.created_at),
    readMinutes: row.read_minutes ?? 5,
    slidesName: row.slides_name ?? undefined,
    summaryProvided: Boolean(row.summary_provided),
    bookIds: (row.note_sources ?? []).map((source) => source.book_id),
  };
}

export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  // Session and profile reads are request-only. Awaiting the connection keeps
  // them (and anything time-relative that follows) out of the static shell.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, university, program, semester")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  const email = user.email ?? "";
  const name = profile?.full_name?.trim() || email.split("@")[0] || "Student";
  const nameParts = name.split(/\s+/).filter(Boolean);
  const initials = nameParts
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return {
    id: user.id,
    email,
    name,
    firstName: nameParts[0] ?? "there",
    initials: initials || "S",
    program: profile?.program?.trim() || "Student",
    university: profile?.university?.trim() || "",
    semester: profile?.semester ?? 1,
  };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

export async function getModules(userId: string) {
  // Relative "last updated" labels are computed below, so this data must be
  // read at request time rather than during the static shell prerender.
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("modules")
    .select(
      "id, code, title, description, semester, accent, next_session, updated_at, refer_books(count), notes(count)"
    )
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as ModuleRow[]).map(mapModule);
}

export async function getModule(userId: string, moduleId: string) {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("modules")
    .select(
      "id, code, title, description, semester, accent, next_session, updated_at, refer_books(count), notes(count)"
    )
    .eq("id", moduleId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return mapModule(data as unknown as ModuleRow);
}

export async function getBooks(moduleId: string): Promise<Book[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("refer_books")
    .select(
      "id, module_id, title, authors, edition, year, pages, file_name, text_path, created_at"
    )
    .eq("module_id", moduleId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as BookRow[]).map((row) => ({
    id: row.id,
    moduleId: row.module_id,
    title: row.title,
    authors: row.authors ?? "Unknown author",
    edition: row.edition ?? "",
    year: row.year ?? 0,
    pages: row.pages ?? 0,
    addedAt: formatDate(new Date(row.created_at)),
    fileName: row.file_name ?? "",
    hasText: Boolean(row.text_path),
  }));
}

export async function getBookDetail(
  moduleId: string,
  bookId: string
): Promise<BookDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("refer_books")
    .select(
      "id, module_id, title, authors, edition, year, pages, file_name, file_path, mime_type, size_bytes, text_path, text_chars, created_at"
    )
    .eq("id", bookId)
    .eq("module_id", moduleId)
    .maybeSingle<BookDetailRow>();

  if (error) throw new Error(error.message);
  if (!data) return null;

  let textPreview = "";
  let textTruncated = false;
  let loadedTextLength = 0;

  if (data.text_path) {
    const { data: textFile } = await supabase.storage
      .from("reference-books")
      .download(data.text_path);

    if (textFile) {
      const text = await textFile.text();
      loadedTextLength = text.length;
      textPreview = text.slice(0, 80_000);
      textTruncated = text.length > textPreview.length;
    }
  }

  const downloadPath = data.file_path ?? data.text_path;
  const downloadName = data.file_path
    ? data.file_name?.trim() || `${data.title.replace(/[^\w.-]+/g, "-")}.pdf`
    : `${data.title.replace(/[^\w.-]+/g, "-")}.txt`;
  let downloadUrl: string | null = null;

  if (downloadPath) {
    const { data: signed } = await supabase.storage
      .from("reference-books")
      .createSignedUrl(downloadPath, 60 * 60, { download: downloadName });

    downloadUrl = signed?.signedUrl ?? null;
  }

  return {
    id: data.id,
    moduleId: data.module_id,
    title: data.title,
    authors: data.authors ?? "Unknown author",
    edition: data.edition ?? "",
    year: data.year ?? 0,
    pages: data.pages ?? 0,
    addedAt: formatDate(new Date(data.created_at)),
    fileName: data.file_name ?? "",
    hasText: Boolean(data.text_path),
    mimeType: data.mime_type ?? "application/octet-stream",
    sizeBytes: data.size_bytes ?? 0,
    textChars: data.text_chars ?? loadedTextLength,
    downloadUrl,
    downloadName,
    textPreview,
    textTruncated,
  };
}

export async function getNotes(
  userId: string,
  moduleId?: string
): Promise<NoteSummary[]> {
  await connection();
  const supabase = await createClient();
  let query = supabase
    .from("notes")
    .select(
      "id, module_id, title, subtitle, lecture_date, created_at, read_minutes, slides_name, summary_provided, note_sources(book_id)"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (moduleId) query = query.eq("module_id", moduleId);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as NoteSummaryRow[]).map(mapNoteSummary);
}

export async function getNote(
  userId: string,
  moduleId: string,
  noteId: string
): Promise<Note | null> {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .select(
      "id, module_id, title, subtitle, lecture_date, created_at, read_minutes, slides_name, summary_provided, input_summary, note_sources(book_id, pages), short_notes(overview, key_points, at_a_glance, terms), note_sections(id, position, heading, blocks, note_section_citations(book_id, page))"
    )
    .eq("id", noteId)
    .eq("module_id", moduleId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as unknown as NoteRow;
  const summary = mapNoteSummary(row);
  const sources = row.note_sources ?? [];
  const shortNoteRow = Array.isArray(row.short_notes)
    ? row.short_notes[0]
    : row.short_notes;

  const sections = [...(row.note_sections ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((section) => ({
      id: section.id,
      heading: section.heading,
      blocks: (section.blocks ?? []) as Block[],
      citations: (section.note_section_citations ?? []).map((citation) => ({
        bookId: citation.book_id,
        page: citation.page,
      })),
    }));

  const shortNoteCitations = sources.flatMap((source) =>
    (source.pages ?? []).map((page) => ({ bookId: source.book_id, page }))
  );

  return {
    ...summary,
    inputSummary: row.input_summary ?? "",
    shortNote: {
      overview: (shortNoteRow?.overview ?? []) as Note["shortNote"]["overview"],
      keyPoints: (shortNoteRow?.key_points ?? []) as Note["shortNote"]["keyPoints"],
      atAGlance: (shortNoteRow?.at_a_glance ??
        []) as Note["shortNote"]["atAGlance"],
      terms: (shortNoteRow?.terms ?? []) as Note["shortNote"]["terms"],
      citations: shortNoteCitations,
    },
    fullNote: sections,
  };
}
