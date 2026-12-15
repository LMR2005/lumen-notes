"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlignLeft,
  Check,
  CheckCircle2,
  FileStack,
  FileText,
  Info,
  Lightbulb,
  LoaderCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { BookCover } from "@/components/book-cover";
import { UploadDropzone } from "@/components/upload-dropzone";
import { createClient } from "@/lib/supabase/client";
import type { Book, Module } from "@/lib/data";

type GenerateFormProps = {
  module: Module;
  moduleBooks: Book[];
  defaultDate: string;
};

const stages = [
  "Reading your lecture input",
  "Preparing linked parts if needed",
  "Searching the reference books",
  "Writing the full notes",
];

const MAX_SLIDES_BYTES = 30 * 1024 * 1024;

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GenerateForm({
  module,
  moduleBooks,
  defaultDate,
}: GenerateFormProps) {
  const router = useRouter();
  const readableBooks = moduleBooks.filter((book) => book.hasText);
  const readableIds = new Set(readableBooks.map((book) => book.id));
  const unreadableCount = moduleBooks.length - readableBooks.length;
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [summary, setSummary] = useState("");
  const [slides, setSlides] = useState<File | null>(null);
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>(
    readableBooks.map((book) => book.id)
  );
  const [generating, setGenerating] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const stageTimers = useRef<number[]>([]);

  const selectedReadableIds = selectedBookIds.filter((id) => readableIds.has(id));
  const hasInput = summary.trim().length > 0 || slides !== null;
  const hasSources = selectedReadableIds.length > 0;
  const canGenerate = hasInput && hasSources && !generating;

  function toggleBook(bookId: string) {
    setSelectedBookIds((current) =>
      current.includes(bookId)
        ? current.filter((id) => id !== bookId)
        : [...current, bookId]
    );
  }

  function clearStageTimers() {
    for (const timer of stageTimers.current) window.clearTimeout(timer);
    stageTimers.current = [];
  }

  async function handleGenerate() {
    if (!canGenerate) return;

    if (slides && slides.size > MAX_SLIDES_BYTES) {
      setError(
        `Slides over ${formatSize(MAX_SLIDES_BYTES)} can't be used. Export a smaller PDF or PPTX.`
      );
      return;
    }

    const slideExtension = slides?.name.toLowerCase().split(".").pop();
    if (slides && slideExtension !== "pdf" && slideExtension !== "pptx") {
      setError(
        "Lecture slides must be a PDF or PPTX file. Save legacy .ppt decks as PDF or PPTX first."
      );
      return;
    }

    setError(null);
    setGenerating(true);
    setStage(0);
    clearStageTimers();
    stageTimers.current = [
      window.setTimeout(() => setStage(1), 2500),
      window.setTimeout(() => setStage(2), 6000),
      window.setTimeout(() => setStage(3), 12000),
    ];

    const supabase = createClient();
    let slidesPath: string | null = null;

    try {
      if (slides) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/");
          return;
        }

        const safeName =
          slides.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "slides";
        const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
        const contentType =
          slides.type ||
          (slideExtension === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.presentationml.presentation");
        const { error: uploadError } = await supabase.storage
          .from("lecture-slides")
          .upload(path, slides, {
            contentType,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(
            `Could not upload the lecture slides: ${uploadError.message}`
          );
        }
        slidesPath = path;
      }

      const response = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId: module.id,
          title: title.trim(),
          date,
          summary,
          bookIds: selectedReadableIds,
          slidesPath,
          slidesName: slides?.name ?? null,
        }),
      });

      const result = (await response.json().catch(() => null)) as {
        noteId?: string;
        noteIds?: string[];
        parts?: number;
        error?: string;
      } | null;

      if (!response.ok || !result?.noteId) {
        throw new Error(
          result?.error ?? "Lumen could not generate this note. Please try again."
        );
      }

      router.push(`/modules/${module.id}/notes/${result.noteId}`);
      router.refresh();
    } catch (caught) {
      if (slidesPath) {
        await supabase.storage.from("lecture-slides").remove([slidesPath]);
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Something went wrong while generating the note."
      );
    } finally {
      clearStageTimers();
      setGenerating(false);
      setStage(0);
    }
  }

  return (
    <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_356px]">
      <section className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Daily input</p>
              <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink">
                What happened in class?
              </h2>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-medium text-ink-faint sm:inline-flex">
              <Sparkles className="size-3 text-forest" />
              Book-grounded
            </span>
          </div>
        </div>

        <fieldset disabled={generating} className="space-y-5 px-5 py-5 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
            <div>
              <label htmlFor="lecture-title" className="label">
                Lecture title <span className="font-normal text-ink-faint">(optional)</span>
              </label>
              <input
                id="lecture-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="field"
                placeholder="e.g. AI and moral responsibility"
              />
            </div>
            <div>
              <label htmlFor="lecture-date" className="label">
                Lecture date
              </label>
              <input
                id="lecture-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="field"
              />
            </div>
          </div>

          <div>
            <span className="label">Lecture slides</span>
            <UploadDropzone
              label="Upload lecture slides"
              accept=".pdf,.pptx"
              hint="PDF or PPTX · optional"
              file={slides}
              onFile={setSlides}
            />
            <p className="mt-2 text-[11px] leading-5 text-ink-faint">
              Small PDF decks are read directly by the AI. Large PDFs and PPTX decks are read as slide text. Legacy .ppt files should be saved as PDF or PPTX first.
            </p>
            <p className="mt-1 text-[11px] leading-5 text-ink-faint">
              There is no fixed page limit. If a lecture is too large for one AI request, Lumen automatically splits it into linked full notes — 2 parts means 2 notes — and the short note image covers every part.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
              and / or
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <div>
            <div className="flex items-end justify-between">
              <label htmlFor="lecture-summary" className="label">
                Lecture summary
              </label>
              <span className="mb-1.5 text-[10.5px] text-ink-faint">
                {summary.length.toLocaleString()} characters
              </span>
            </div>
            <textarea
              id="lecture-summary"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              rows={7}
              className="field resize-y leading-6"
              placeholder="Paste your notes or a rough summary of the lecture. Themes, case studies, definitions, anything you remember. Lumen will connect it to the module's books."
            />
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-5 text-ink-faint">
              <AlignLeft className="mt-0.5 size-3.5 shrink-0" />
              A rough summary is enough. Lumen will expand the important points
              using the module&apos;s books.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
              <p className="text-[12px] leading-5 text-clay">{error}</p>
            </div>
          )}

          {generating && (
            <div className="rounded-xl border border-forest/15 bg-forest-soft/50 p-4">
              <p className="text-[12.5px] font-medium text-forest-deep">
                Building your note…
              </p>
              <ul className="mt-2.5 space-y-1.5">
                {stages.map((item, index) => (
                  <li
                    key={item}
                    className={`flex items-center gap-2 text-[11.5px] ${
                      index <= stage ? "text-forest-deep" : "text-forest/40"
                    }`}
                  >
                    {index < stage ? (
                      <Check className="size-3.5" />
                    ) : index === stage ? (
                      <LoaderCircle className="size-3.5 animate-spin" />
                    ) : (
                      <span className="size-3.5 text-center">·</span>
                    )}
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[10.5px] leading-4 text-forest/70">
                This can take a few minutes for long decks while Lumen reads the books and writes the
                linked notes.
              </p>
            </div>
          )}
        </fieldset>

        <div className="flex flex-col gap-3 border-t border-line bg-surface-2/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-1.5 text-[11px] text-ink-faint">
            <Info className="size-3.5 shrink-0" />
            {!hasInput
              ? "Add a summary or slides to continue."
              : readableBooks.length === 0
                ? "Add a book with readable text before generating notes."
                : !hasSources
                  ? "Select at least one readable reference book."
                  : `Grounded in ${selectedReadableIds.length} of ${readableBooks.length} readable books.`}
          </p>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={!canGenerate}
            className="btn-primary shrink-0"
          >
            {generating ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                Generating note…
              </>
            ) : (
              <>
                <Sparkles className="size-4" />
                Generate full note
              </>
            )}
          </button>
        </div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-6">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <div>
              <p className="eyebrow">Grounding</p>
              <h2 className="mt-0.5 font-serif text-lg font-semibold tracking-tight text-ink">
                Your reference books
              </h2>
            </div>
            <span className="rounded-full bg-forest-soft px-2.5 py-1 text-[10px] font-semibold text-forest">
              {selectedReadableIds.length}/{readableBooks.length}
            </span>
          </div>

          <div className="divide-y divide-line">
            {moduleBooks.map((book) => {
              const selected = selectedBookIds.includes(book.id);
              const readable = book.hasText;
              return (
                <label
                  key={book.id}
                  className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
                    readable ? "cursor-pointer" : "cursor-not-allowed opacity-65"
                  } ${selected ? "bg-forest-soft/25" : "hover:bg-surface-2"}`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    disabled={!readable}
                    onChange={() => toggleBook(book.id)}
                    className="mt-1 size-4 shrink-0 rounded border-line-strong accent-forest disabled:opacity-40"
                  />
                  <BookCover title={book.title} accent={module.accent} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-[12px] font-medium leading-4.5 text-ink">
                      {book.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-ink-faint">
                      {book.authors}
                    </span>
                    <span className="mt-1 block text-[9.5px] text-ink-faint">
                      {book.edition ? `${book.edition} · ` : ""}
                      {book.pages > 0 ? `${book.pages} pp.` : "Pages unknown"}
                      {!readable ? " · No readable text" : ""}
                    </span>
                  </span>
                  {selected && readable && (
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-forest" />
                  )}
                </label>
              );
            })}
          </div>

          {unreadableCount > 0 && (
            <p className="border-t border-line px-4 py-2.5 text-[10.5px] leading-4 text-ink-faint">
              {unreadableCount === 1
                ? "1 book has no readable text and won't be used."
                : `${unreadableCount} books have no readable text and won't be used.`}
            </p>
          )}

          {!hasSources && (
            <p className="border-t border-line bg-clay-soft/60 px-4 py-2.5 text-[10.5px] leading-4 text-clay">
              {readableBooks.length === 0
                ? "Add a book with readable text before generating notes."
                : "Keep at least one readable book selected — notes need a grounding source."}
            </p>
          )}

          <div className="border-t border-line p-3">
            <Link
              href={`/modules/${module.id}/books/new`}
              className="btn-secondary btn-sm w-full"
            >
              <Plus className="size-3.5" />
              Add another book
            </Link>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
            What you&apos;ll get
          </h2>
          <div className="mt-3 space-y-3">
            <div className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-highlighter/50 text-[#7a5f16]">
                <FileText className="size-4" />
              </span>
              <div>
                <p className="text-[12px] font-medium text-ink">Short note image</p>
                <p className="mt-0.5 text-[10.5px] leading-4 text-ink-faint">
                  A one-page A4 PNG you can generate from the note, download, or delete.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-forest-soft text-forest">
                <FileStack className="size-4" />
              </span>
              <div>
                <p className="text-[12px] font-medium text-ink">Full detailed note</p>
                <p className="mt-0.5 text-[10.5px] leading-4 text-ink-faint">
                  Structured sections grounded in your lecture and the selected books. Oversized lectures become linked parts.
                </p>
              </div>
            </div>
          </div>
          <p className="mt-3 border-t border-line pt-3 text-[10px] leading-4 text-ink-faint">
            The full note is saved to your module and can be copied or downloaded.
            Short notes are saved as PNG images in the same module.
          </p>
        </section>

        <div className="rounded-2xl border border-line bg-surface-2/70 p-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-surface text-forest shadow-sm">
            <Lightbulb className="size-4" />
          </span>
          <p className="mt-2.5 text-[11.5px] font-medium text-ink">
            Only have a summary?
          </p>
          <p className="mt-1 text-[10.5px] leading-4.5 text-ink-soft">
            That&apos;s enough. Lumen will use the module&apos;s books to add
            definitions, context, and supporting detail.
          </p>
        </div>
      </aside>
    </div>
  );
}
