export type AccentName = "forest" | "ocean" | "clay" | "plum";

export type PlanTier = "trial" | "full";

export type AppUser = {
  id: string;
  email: string;
  name: string;
  firstName: string;
  initials: string;
  program: string;
  university: string;
  semester: number;
  plan: PlanTier;
  isAdmin: boolean;
};

export type Module = {
  id: string;
  code: string;
  title: string;
  description: string;
  semester: number;
  accent: AccentName;
  nextSession: string;
  updatedAt: string;
};

export type ModuleWithCounts = Module & {
  bookCount: number;
  noteCount: number;
};

export type Book = {
  id: string;
  moduleId: string;
  title: string;
  authors: string;
  edition: string;
  year: number;
  pages: number;
  addedAt: string;
  fileName: string;
  /** False for EPUBs or older uploads that have no extracted text to read. */
  hasText: boolean;
};

export type Span = {
  text: string;
  mark?: boolean;
};

export type Citation = {
  bookId: string;
  page: string;
};

export type WorkedStep = {
  /** Short instruction or explanation for this step (one or two sentences). */
  text: string;
  /** The equation or expression for this step, shown large on its own line. */
  equation?: string;
};

export type Block =
  | { kind: "p"; spans: Span[] }
  | { kind: "list"; ordered?: boolean; items: Span[][] }
  | { kind: "quote"; text: string; attribution: string }
  /** A worked question from the lecture input, with its answer shown. */
  | {
      kind: "example";
      question: string;
      /** Structured, step-by-step working. */
      steps?: WorkedStep[];
      /** Short final answer or conclusion. */
      answer?: string;
      /** Legacy single-paragraph solution from older notes. */
      solution?: string;
    }
  /** A question based on a reference book; no answer is stored or shown. */
  | { kind: "practice"; question: string; bookId: string; page: string }
  /** A small numeric chart rendered as inline SVG. */
  | {
      kind: "chart";
      chartType: "bar" | "line";
      title: string;
      caption?: string;
      labels: string[];
      values: number[];
      unit?: string;
    }
  /** A process, cycle, or hierarchy rendered as a step diagram. */
  | {
      kind: "diagram";
      title: string;
      caption?: string;
      steps: { label: string; detail?: string }[];
    };

export type NoteSection = {
  id: string;
  heading: string;
  blocks: Block[];
  citations: Citation[];
};

export type ShortNote = {
  overview: Span[];
  keyPoints: Span[][];
  atAGlance: { label: string; value: string }[];
  terms: { term: string; definition: string }[];
  citations: Citation[];
  imageUrl?: string;
  imageName?: string;
  imageGeneratedAt?: string;
};

export type CombinedShortNote = {
  id: string;
  moduleId: string;
  title: string;
  noteIds: string[];
  lectureCount: number;
  imageUrl: string;
  imageName: string;
  createdAt: string;
};

export type Note = {
  id: string;
  moduleId: string;
  title: string;
  subtitle: string;
  lectureDate: string;
  createdAt: string;
  readMinutes: number;
  slidesName?: string;
  summaryProvided: boolean;
  inputSummary: string;
  bookIds: string[];
  /** Shared id when a long lecture was split into several linked notes. */
  partGroupId?: string | null;
  partNumber: number;
  partCount: number;
  shortNote: ShortNote;
  fullNote: NoteSection[];
};

/** Lightweight note row used by the dashboard and library listings. */
export type NoteSummary = {
  id: string;
  moduleId: string;
  title: string;
  subtitle: string;
  lectureDate: string;
  createdAt: string;
  readMinutes: number;
  slidesName?: string;
  summaryProvided: boolean;
  hasShortNoteImage: boolean;
  bookIds: string[];
  partGroupId?: string | null;
  partNumber: number;
  partCount: number;
};

export function getCitationsForNote(note: Note) {
  const all = [
    ...note.shortNote.citations,
    ...note.fullNote.flatMap((section) => section.citations),
  ];
  const byBook = new Map<string, Set<string>>();

  for (const citation of all) {
    const pages = byBook.get(citation.bookId) ?? new Set<string>();
    pages.add(citation.page);
    byBook.set(citation.bookId, pages);
  }

  return note.bookIds.map((bookId) => ({
    bookId,
    pages: Array.from(byBook.get(bookId) ?? []),
  }));
}
