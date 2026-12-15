"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Download,
  FileText,
  LoaderCircle,
  Pencil,
  Presentation,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Book, Block, Module, Note, Span } from "@/lib/data";
import { ChartVisual, DiagramVisual } from "@/components/note-visuals";

type PartLink = {
  id: string;
  partNumber: number;
  partCount: number;
  title: string;
};

type NoteReaderProps = {
  note: Note;
  module: Module;
  books: Book[];
  citations: { bookId: string; pages: string[] }[];
  partLinks?: PartLink[];
};

type Mode = "short" | "full";

function shortAuthor(authors: string) {
  const firstAuthor = authors.split(" & ")[0];
  const parts = firstAuthor.split(" ");
  return parts[parts.length - 1];
}

function SpanText({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((span, index) =>
        span.mark ? (
          <mark key={index}>{span.text}</mark>
        ) : (
          <span key={index}>{span.text}</span>
        )
      )}
    </>
  );
}

/** Renders simple powers such as x^2 or (2x + 1)^5 with a real superscript. */
function EquationText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const pattern = /\^(?:\{([^}]+)\}|\(([^)]+)\)|([A-Za-z0-9+\-]+))/g;
  let lastIndex = 0;
  let match = pattern.exec(text);
  let key = 0;

  while (match) {
    nodes.push(text.slice(lastIndex, match.index));
    const exponent = match[1] ?? match[2] ?? match[3] ?? "";
    nodes.push(
      <sup key={key} className="text-[0.58em] font-semibold">
        {exponent}
      </sup>
    );
    key += 1;
    lastIndex = pattern.lastIndex;
    match = pattern.exec(text);
  }

  nodes.push(text.slice(lastIndex));
  return <>{nodes}</>;
}

/** Like SpanText, but renders powers such as x^2 as superscripts. */
function BlockView({
  block,
  bookMap,
}: {
  block: Block;
  bookMap: Map<string, Book>;
}) {
  if (block.kind === "p") {
    return (
      <p className="font-note text-[14px] leading-[1.8] text-ink">
        <SpanText spans={block.spans} />
      </p>
    );
  }

  if (block.kind === "quote") {
    return (
      <blockquote className="rounded-r-lg border-l-2 border-highlighter-strong bg-highlighter/20 px-4 py-3">
        <p className="font-note text-[13.5px] italic leading-6 text-ink">
          “{block.text}”
        </p>
        <footer className="mt-1.5 text-[9.5px] font-medium uppercase tracking-[0.1em] text-ink-faint">
          {block.attribution}
        </footer>
      </blockquote>
    );
  }

  if (block.kind === "example") {
    const hasEquations = (block.steps ?? []).some((step) => step.equation);

    return (
      <div className="overflow-hidden rounded-xl border border-forest/25 bg-forest-soft/25">
        <div className="flex items-center gap-1.5 border-b border-forest/15 bg-forest-soft/50 px-4 py-2.5">
          <Pencil className="size-3 text-forest" />
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-forest">
            Worked example
          </p>
        </div>

        <div className="p-4">
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
            Question
          </p>
          <p className="mt-1.5 font-note text-[14px] font-semibold leading-6 text-ink">
            <EquationText text={block.question} />
          </p>

          <div className="mt-3.5 border-t border-forest/15 pt-3.5">
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-forest">
              Answer
            </p>

            {block.steps && block.steps.length > 0 ? (
              <ol className="mt-2.5 space-y-3.5">
                {block.steps.map((step, index) => (
                  <li key={index}>
                    <p className="font-note text-[13px] leading-6 text-ink-soft">
                      <span className="mr-1 font-sans text-[10.5px] font-semibold uppercase tracking-[0.06em] text-forest">
                        Step {index + 1}:
                      </span>
                      {step.text}
                    </p>
                    {step.equation ? (
                      <p className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-lg border border-forest/15 bg-surface px-3.5 py-2.5 font-serif text-[20px] font-semibold leading-relaxed tracking-tight text-ink sm:text-[23px]">
                        <EquationText text={step.equation} />
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : block.solution ? (
              <p className="mt-2 whitespace-pre-wrap font-note text-[13px] leading-6 text-ink">
                {block.solution}
              </p>
            ) : null}

            {block.answer ? (
              <div className="mt-4 rounded-lg border border-forest/25 bg-surface px-3.5 py-3">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-forest">
                  Final answer
                </p>
                <p
                  className={
                    hasEquations
                      ? "mt-1 overflow-x-auto whitespace-pre-wrap font-serif text-[20px] font-semibold leading-relaxed tracking-tight text-ink sm:text-[22px]"
                      : "mt-1 font-note text-[13.5px] font-medium leading-6 text-ink"
                  }
                >
                  {hasEquations ? (
                    <EquationText text={block.answer} />
                  ) : (
                    block.answer
                  )}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (block.kind === "practice") {
    const book = bookMap.get(block.bookId);
    return (
      <div className="rounded-xl border border-line bg-surface-2/50 p-4">
        <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
          <BookOpen className="size-3 text-forest" />
          Try it yourself
        </p>
        <p className="mt-2 font-note text-[13.5px] leading-6 text-ink">
          <EquationText text={block.question} />
        </p>
        <p className="mt-2.5 flex items-center gap-1.5 text-[9px] text-ink-faint">
          <span className="size-1.5 rounded-full bg-forest/60" />
          No answer given — solve it on your own.
          {book ? ` Source: ${book.title}` : ""} · p. {block.page}
        </p>
      </div>
    );
  }

  if (block.kind === "chart") {
    return <ChartVisual block={block} />;
  }

  if (block.kind === "diagram") {
    return <DiagramVisual block={block} />;
  }

  if (block.ordered) {
    return (
      <ol className="list-decimal space-y-1.5 pl-5 font-note text-[14px] leading-6.5 text-ink marker:text-[11px] marker:font-sans marker:text-ink-faint">
        {block.items.map((item, index) => (
          <li key={index} className="pl-1">
            <SpanText spans={item} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ul className="space-y-2">
      {block.items.map((item, index) => (
        <li key={index} className="flex gap-2.5">
          <span className="mt-[9px] size-1.5 shrink-0 rounded-[2px] bg-highlighter-strong" />
          <span className="font-note text-[14px] leading-6.5 text-ink">
            <SpanText spans={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function NoteReader({
  note,
  module,
  books,
  citations,
  partLinks = [],
}: NoteReaderProps) {
  const router = useRouter();
  const hasShortNoteContent =
    note.shortNote.overview.length > 0 || note.shortNote.keyPoints.length > 0;
  const hasShortNoteImage = Boolean(note.shortNote.imageUrl);
  const [mode, setMode] = useState<Mode>("short");
  const activeMode: Mode = mode;
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [shortNoteError, setShortNoteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const bookMap = new Map(books.map((book) => [book.id, book]));
  const citationMap = new Map(citations.map((item) => [item.bookId, item.pages]));
  const sourceList = note.bookIds
    .map((id) => bookMap.get(id))
    .filter((book): book is Book => Boolean(book));

  const linkedParts = [...partLinks]
    .filter((part) => part.partCount > 1)
    .sort((a, b) => a.partNumber - b.partNumber);
  const currentPartIndex = linkedParts.findIndex((part) => part.id === note.id);
  const previousPart =
    currentPartIndex > 0 ? linkedParts[currentPartIndex - 1] : undefined;
  const nextPart =
    currentPartIndex >= 0 && currentPartIndex < linkedParts.length - 1
      ? linkedParts[currentPartIndex + 1]
      : undefined;

  const contentSections = note.fullNote.filter(
    (section) =>
      !/^worked examples/i.test(section.heading) &&
      !/^practice questions/i.test(section.heading)
  );

  async function createShortNote() {
    if (generating) return;
    setGenerating(true);
    setShortNoteError("");
    try {
      const response = await fetch(`/api/notes/${note.id}/short-note`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Lumen could not create the short note image.");
      }
      setMode("short");
      router.refresh();
    } catch (error) {
      setShortNoteError(
        error instanceof Error ? error.message : "Lumen could not create the short note image."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function deleteShortNote() {
    if (deleting) return;
    if (!window.confirm("Delete this short note image? You can generate it again later.")) {
      return;
    }
    setDeleting(true);
    setShortNoteError("");
    try {
      const response = await fetch(`/api/notes/${note.id}/short-note`, { method: "DELETE" });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Could not delete the short note.");
      }
      setMode("full");
      router.refresh();
    } catch (error) {
      setShortNoteError(error instanceof Error ? error.message : "Could not delete the short note.");
    } finally {
      setDeleting(false);
    }
  }

  function selectMode(next: Mode) {
    setMode(next);
  }

  function spansToText(spans: Span[]) {
    return spans.map((span) => span.text).join("");
  }

  function noteToText() {
    const lines: string[] = [];
    lines.push(`LUMEN ${activeMode === "short" ? "SHORT NOTE" : "FULL NOTE"}`);
    lines.push(`${module.code} — ${module.title}`);
    lines.push(note.title);
    lines.push(note.subtitle);
    lines.push(`Lecture date: ${note.lectureDate}`);
    lines.push(
      `Grounded in: ${sourceList.map((book) => book.title).join("; ")}`
    );
    lines.push("");

    if (activeMode === "short") {
      lines.push("OVERVIEW");
      lines.push(spansToText(note.shortNote.overview));
      lines.push("");
      lines.push("WHAT WE COVERED");
      contentSections.forEach((section, index) => {
        lines.push(`${index + 1}. ${section.heading}`);
      });
      lines.push("");
      lines.push("KEY POINTS");
      note.shortNote.keyPoints.forEach((point, index) => {
        lines.push(`${index + 1}. ${spansToText(point)}`);
      });
      lines.push("");
      lines.push("AT A GLANCE");
      note.shortNote.atAGlance.forEach((item) => {
        lines.push(`${item.label}: ${item.value}`);
      });
      lines.push("");
      lines.push("KEY TERMS");
      note.shortNote.terms.forEach((term) => {
        lines.push(`${term.term}: ${term.definition}`);
      });
      lines.push("");
      lines.push("SOURCES");
      note.bookIds.forEach((bookId) => {
        const book = bookMap.get(bookId);
        if (!book) return;
        const pages = citationMap.get(bookId)?.join(", ") ?? "—";
        lines.push(`${book.authors}, ${book.title} (pp. ${pages})`);
      });
    } else {
      note.fullNote.forEach((section, index) => {
        lines.push(`${index + 1}. ${section.heading}`);
        section.blocks.forEach((block) => {
          if (block.kind === "p") {
            lines.push(spansToText(block.spans));
          } else if (block.kind === "quote") {
            lines.push(`“${block.text}” — ${block.attribution}`);
          } else if (block.kind === "example") {
            lines.push(`Worked example: ${block.question}`);
            block.steps?.forEach((step, stepIndex) => {
              lines.push(`Step ${stepIndex + 1}: ${step.text}`);
              if (step.equation) lines.push(step.equation);
            });
            if (block.solution) lines.push(`Answer: ${block.solution}`);
            if (block.answer) lines.push(`Final answer: ${block.answer}`);
          } else if (block.kind === "practice") {
            const book = bookMap.get(block.bookId);
            lines.push(`Practice: ${block.question}`);
            lines.push(
              `Source: ${book ? book.title : "reference book"} p. ${block.page} (no answer provided)`
            );
          } else if (block.kind === "chart") {
            lines.push(`Chart: ${block.title}`);
            block.labels.forEach((label, itemIndex) => {
              const value = block.values[itemIndex] ?? 0;
              lines.push(
                `- ${label}: ${value}${block.unit ? ` ${block.unit}` : ""}`
              );
            });
          } else if (block.kind === "diagram") {
            lines.push(`Diagram: ${block.title}`);
            block.steps.forEach((step, itemIndex) => {
              lines.push(
                `${itemIndex + 1}. ${step.label}${step.detail ? ` — ${step.detail}` : ""}`
              );
            });
          } else {
            block.items.forEach((item, itemIndex) => {
              lines.push(
                `${block.ordered ? `${itemIndex + 1}.` : "•"} ${spansToText(item)}`
              );
            });
          }
        });
        if (section.citations.length > 0) {
          lines.push(
            `Sources: ${section.citations
              .map((citation) => {
                const book = bookMap.get(citation.bookId);
                return `${book ? shortAuthor(book.authors) : "Source"} pp. ${citation.page}`;
              })
              .join("; ")}`
          );
        }
        lines.push("");
      });
    }

    lines.push(`Generated by Lumen · ${note.createdAt}`);
    return lines.join("\n");
  }

  async function copyNote() {
    try {
      await navigator.clipboard.writeText(noteToText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function downloadNote() {
    const blob = new Blob([noteToText()], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${module.code.toLowerCase().replace(/\s+/g, "-")}-${note.id}-${activeMode}-note.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 1800);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_18px_50px_-40px_rgba(29,42,36,0.5)] print:rounded-none print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2.5 sm:px-4 print:hidden">
        <div
          className="flex items-center rounded-lg border border-line bg-surface-2 p-0.5"
          role="tablist"
          aria-label="Note version"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "short"}
            onClick={() => selectMode("short")}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-all ${
              activeMode === "short"
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            Short note
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "full"}
            onClick={() => selectMode("full")}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-all ${
              activeMode === "full"
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            Full note
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {activeMode === "short" ? (
            hasShortNoteImage ? (
              <>
                <a
                  href={note.shortNote.imageUrl}
                  download={note.shortNote.imageName ?? undefined}
                  className="btn-secondary btn-sm"
                  title="Download this short note as a PNG image"
                >
                  <Download className="size-3.5" />
                  <span className="hidden sm:inline">Download PNG</span>
                  <span className="sm:hidden">Save</span>
                </a>
                <button
                  type="button"
                  onClick={deleteShortNote}
                  disabled={deleting}
                  className="btn-secondary btn-sm text-clay disabled:cursor-progress disabled:opacity-70"
                  title="Delete this short note image"
                >
                  {deleting ? (
                    <LoaderCircle className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5" />
                  )}
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </>
            ) : null
          ) : (
            <>
              <button
                type="button"
                onClick={copyNote}
                className="icon-btn"
                aria-label="Copy full note text"
                title="Copy full note"
              >
                {copied ? (
                  <Check className="size-4 text-forest" />
                ) : (
                  <Copy className="size-4" />
                )}
              </button>
              <button
                type="button"
                onClick={downloadNote}
                className="btn-secondary btn-sm"
                title="Download the full note as a text file"
              >
                {downloaded ? (
                  <Check className="size-3.5 text-forest" />
                ) : (
                  <Download className="size-3.5" />
                )}
                {downloaded ? "Saved" : "Download"}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="paper-grain bg-paper/60 p-3 sm:p-5 lg:p-6 print:bg-white print:p-0">
        {activeMode === "short" ? (
          <div className="mx-auto max-w-[820px]">
            {note.shortNote.imageUrl ? (
              <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_18px_45px_-30px_rgba(29,42,36,0.35)]">
                <Image
                  src={note.shortNote.imageUrl}
                  alt={`Saved one-page short note image for ${note.title}`}
                  width={1240}
                  height={1754}
                  unoptimized
                  className="block h-auto w-full"
                />
              </div>
            ) : (
              <div className="flex aspect-[1240/1754] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface-2/30 px-8 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-forest text-white">
                  {generating ? (
                    <LoaderCircle className="size-6 animate-spin" />
                  ) : (
                    <Presentation className="size-6" />
                  )}
                </span>
                <p className="text-[14px] font-semibold text-ink">
                  {generating
                    ? "Drawing your short note image…"
                    : hasShortNoteContent
                      ? "Your one-page brief is ready to draw"
                      : "No short note image saved yet"}
                </p>
                <p className="max-w-[46ch] text-[11.5px] leading-5 text-ink-soft">
                  {generating
                    ? "Lumen is drawing an original A4 image from this note: a mind map, charts, key terms, and a subject-specific backdrop."
                    : hasShortNoteContent
                      ? "The brief already exists. Generate the saved A4 PNG to see it as a finished revision page you can download or delete."
                      : "Generate one A4 PNG from this note. The image is saved with the note, so you can download or delete it any time."}
                </p>
                {shortNoteError ? (
                  <p className="rounded-lg border border-clay/25 bg-clay-soft/50 px-3 py-2 text-[10.5px] leading-4 text-clay">
                    {shortNoteError}
                  </p>
                ) : null}
                {!generating ? (
                  <button
                    type="button"
                    onClick={createShortNote}
                    className="btn-primary btn-sm mt-1"
                  >
                    <Sparkles className="size-3.5" />
                    Generate short note image
                  </button>
                ) : null}
              </div>
            )}
            {note.shortNote.imageUrl ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10.5px] text-ink-faint">
                  Saved PNG · A4 portrait · 1240 × 1754 px
                  {note.shortNote.imageGeneratedAt
                    ? ` · ${note.shortNote.imageGeneratedAt}`
                    : ""}
                </p>
                <div className="flex items-center gap-1.5">
                  <a
                    href={note.shortNote.imageUrl}
                    download={note.shortNote.imageName ?? undefined}
                    className="btn-secondary btn-sm"
                  >
                    <Download className="size-3.5" />
                    Download PNG
                  </a>
                  <button
                    type="button"
                    onClick={deleteShortNote}
                    disabled={deleting}
                    className="btn-secondary btn-sm text-clay disabled:cursor-progress disabled:opacity-70"
                  >
                    {deleting ? (
                      <LoaderCircle className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                    Delete
                  </button>
                </div>
              </div>
            ) : null}
            {shortNoteError && note.shortNote.imageUrl ? (
              <p className="mt-2 rounded-lg border border-clay/25 bg-clay-soft/50 px-3 py-2 text-[10.5px] leading-4 text-clay">
                {shortNoteError}
              </p>
            ) : null}
          </div>
        ) : (
        <article className="note-sheet mx-auto max-w-[820px] rounded-xl border border-line px-5 py-7 sm:px-9 sm:py-9 lg:px-11 print:max-w-none print:rounded-none print:border-0 print:px-0 print:py-0 print:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow">
              {module.code} · {module.title}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {note.partCount > 1 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-forest">
                  Part {note.partNumber} of {note.partCount}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-highlighter/40 px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#7a5f16]">
                Full detailed note
              </span>
            </div>
          </div>

          <h1 className="mt-4 font-serif text-[29px] font-semibold leading-[1.12] tracking-tight text-ink sm:text-[36px]">
            {note.title}
          </h1>
          <p className="mt-2.5 max-w-2xl font-note text-[13.5px] leading-6 text-ink-soft sm:text-[14.5px]">
            {note.subtitle}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-ink-faint">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3" />
              {note.lectureDate}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3" />
              {note.readMinutes} min read
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3" />
              Grounded in {sourceList.length} reference books
            </span>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-ink/15" />
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.22em] text-ink-faint">
              Full note
            </span>
            <span className="h-px flex-1 bg-ink/15" />
          </div>

          <div className="mt-6">
              {note.fullNote.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="mt-7 scroll-mt-24 first:mt-0"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="font-serif text-[12px] font-medium text-ink-faint">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2 className="font-serif text-[20px] font-semibold leading-snug tracking-tight text-ink">
                      {section.heading}
                    </h2>
                  </div>
                  <div className="mt-3 space-y-3 pl-7">
                    {section.blocks.map((block, blockIndex) => (
                      <BlockView
                        key={blockIndex}
                        block={block}
                        bookMap={bookMap}
                      />
                    ))}
                    {section.citations.length > 0 && (
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line/70 pt-2.5 text-[9px] text-ink-faint">
                        <BookOpen className="size-3" />
                        <span className="font-medium uppercase tracking-[0.08em]">
                          Sources
                        </span>
                        {section.citations.map((citation) => {
                          const book = bookMap.get(citation.bookId);
                          return (
                            <span key={`${citation.bookId}-${citation.page}`}>
                              {book ? shortAuthor(book.authors) : "Source"} pp.{" "}
                              {citation.page}
                            </span>
                          );
                        })}
                      </p>
                    )}
                  </div>
                </section>
              ))}

              <div className="mt-8 rounded-xl border border-line bg-paper/60 p-4">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.18em] text-ink-faint">
                  Reference books used
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {sourceList.map((book) => (
                    <div key={book.id} className="flex gap-2.5">
                      <BookOpen className="mt-0.5 size-3.5 shrink-0 text-forest" />
                      <div>
                        <p className="text-[10.5px] font-medium leading-4 text-ink">
                          {book.title}
                        </p>
                        <p className="mt-0.5 text-[9.5px] text-ink-faint">
                          {book.authors} · pp.{" "}
                          {citationMap.get(book.id)?.join(", ") ?? "—"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-5 text-[9px] text-ink-faint">
                Generated by Lumen · {note.createdAt} · Full detailed note
              </p>

              {linkedParts.length > 1 && (
                <nav
                  aria-label="Linked note parts"
                  className="mt-8 border-t border-line pt-5 print:hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="eyebrow">Linked parts</p>
                    <p className="text-[10px] text-ink-faint">
                      Part {note.partNumber} of {note.partCount} · short note
                      covers all parts
                    </p>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {previousPart ? (
                      <Link
                        href={`/modules/${module.id}/notes/${previousPart.id}`}
                        className="btn-secondary btn-sm justify-start"
                      >
                        <ArrowLeft className="size-3.5" />
                        Previous · Part {previousPart.partNumber}
                      </Link>
                    ) : (
                      <div className="rounded-lg border border-line/60 px-3 py-2 text-[10.5px] text-ink-faint">
                        First part of this lecture
                      </div>
                    )}
                    {nextPart ? (
                      <Link
                        href={`/modules/${module.id}/notes/${nextPart.id}`}
                        className="btn-secondary btn-sm justify-end sm:justify-end"
                      >
                        Next · Part {nextPart.partNumber}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    ) : (
                      <div className="rounded-lg border border-line/60 px-3 py-2 text-[10.5px] text-ink-faint sm:text-right">
                        Final part of this lecture
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {linkedParts.map((part) => (
                      <Link
                        key={part.id}
                        href={`/modules/${module.id}/notes/${part.id}`}
                        aria-current={part.id === note.id ? "page" : undefined}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-medium transition-colors ${
                          part.id === note.id
                            ? "border-forest bg-forest-soft/60 text-forest-deep"
                            : "border-line text-ink-soft hover:border-forest hover:text-forest"
                        }`}
                        title={part.title}
                      >
                        Part {part.partNumber}
                      </Link>
                    ))}
                  </div>
                </nav>
              )}
          </div>
        </article>
        )}
      </div>
    </div>
  );
}

export function NoteInputSummary({ note }: { note: Note }) {
  return (
    <div className="space-y-3">
      {note.slidesName && (
        <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-2/60 px-3 py-2">
          <span className="flex size-7 items-center justify-center rounded-md bg-surface text-clay shadow-sm">
            <Presentation className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-ink">
              {note.slidesName}
            </p>
            <p className="text-[9.5px] text-ink-faint">Lecture slides</p>
          </div>
        </div>
      )}
      {note.summaryProvided && (
        <div className="rounded-lg border border-line bg-surface-2/60 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[9.5px] font-medium uppercase tracking-[0.1em] text-ink-faint">
            <AlignLeft className="size-3" />
            Lecture summary
          </p>
          <p className="mt-1.5 line-clamp-4 text-[10.5px] leading-4.5 text-ink-soft">
            {note.inputSummary}
          </p>
        </div>
      )}
      <p className="flex items-center gap-1.5 text-[9.5px] text-ink-faint">
        <FileText className="size-3" />
        {note.slidesName ? "Slides + summary" : "Summary only"} · augmented from{" "}
        {note.bookIds.length} books
      </p>
    </div>
  );
}
