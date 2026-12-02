import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Download,
  FileText,
  Info,
  ScanText,
} from "lucide-react";
import { BookCover } from "@/components/book-cover";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteBookButton } from "@/components/delete-book";
import { accentStyles } from "@/lib/accents";
import { getBookDetail, getModule, requireUser } from "@/lib/supabase/queries";

export const instant = false;

export const metadata = { title: "Reference book — Lumen" };

function formatSize(bytes: number) {
  if (bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatCount(value: number) {
  return value.toLocaleString("en-US");
}

export default async function BookPage({
  params,
}: {
  params: Promise<{ moduleId: string; bookId: string }>;
}) {
  const { moduleId, bookId } = await params;
  const user = await requireUser();
  const activeModule = await getModule(user.id, moduleId);

  if (!activeModule) notFound();

  const book = await getBookDetail(moduleId, bookId);
  if (!book) notFound();

  const styles = accentStyles[activeModule.accent];

  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[
          { label: "Modules", href: "/modules" },
          { label: activeModule.title, href: `/modules/${activeModule.id}` },
          { label: "Reference book" },
        ]}
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/modules/${activeModule.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium text-ink-soft transition-colors hover:text-forest"
        >
          <ArrowLeft className="size-3.5" />
          Back to {activeModule.code}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {book.downloadUrl ? (
            <a
              href={book.downloadUrl}
              className="btn-secondary btn-sm"
              download={book.downloadName}
            >
              <Download className="size-3.5" />
              Download
            </a>
          ) : null}
          <DeleteBookButton
            bookId={book.id}
            moduleId={activeModule.id}
            title={book.title}
          />
        </div>
      </div>

      <header className="card mt-5 overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-6">
          <BookCover title={book.title} accent={activeModule.accent} size="md" />

          <div className="min-w-0 flex-1">
            <p className="eyebrow">{activeModule.code} · Reference book</p>
            <h1 className="mt-2 font-serif text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
              {book.title}
            </h1>
            <p className="mt-2 text-[13px] text-ink-soft">{book.authors}</p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {book.edition ? <span className="chip">{book.edition}</span> : null}
              {book.year > 0 ? <span className="chip">{book.year}</span> : null}
              <span className="chip">
                <FileText className="size-3 text-ink-faint" />
                {book.pages > 0
                  ? `${formatCount(book.pages)} pages`
                  : "Page count unknown"}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  book.hasText
                    ? `${styles.soft} ${styles.text}`
                    : "border border-line bg-surface text-ink-faint"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    book.hasText ? styles.dot : "bg-ink-faint/60"
                  }`}
                />
                {book.hasText ? "Readable text ready" : "No readable text"}
              </span>
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-line bg-surface-2/70 px-4 py-3 sm:w-[190px]">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Added to module
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11.5px] font-medium text-ink">
              <CalendarDays className="size-3.5 text-forest" />
              {book.addedAt}
            </p>
            <p className="mt-1 text-[10px] text-ink-faint">
              Used by every note in this module
            </p>
          </div>
        </div>
      </header>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_318px]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Book contents</p>
              <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink">
                Extracted text
              </h2>
            </div>
            {book.textChars > 0 ? (
              <span className="chip">
                <ScanText className="size-3 text-forest" />
                {formatCount(book.textChars)} characters
              </span>
            ) : null}
          </div>

          {book.textPreview ? (
            <>
              <div className="max-h-[68vh] overflow-auto bg-paper/40 px-4 py-4 sm:px-6">
                <pre className="whitespace-pre-wrap break-words font-note text-[12.5px] leading-[1.85] text-ink">
                  {book.textPreview}
                </pre>
              </div>
              <p className="flex items-start gap-2 border-t border-line bg-surface-2/60 px-5 py-3 text-[10.5px] leading-4 text-ink-faint">
                <Info className="mt-0.5 size-3.5 shrink-0 text-forest" />
                {book.textTruncated
                  ? "Showing the first 80,000 characters. The full text is stored and used when generating notes."
                  : "This is the full extracted text Lumen reads when generating notes."}{" "}
                Page markers such as “--- Page 12 ---” map book citations to pages.
              </p>
            </>
          ) : (
            <div className="px-5 py-12 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
                <BookOpen className="size-5" />
              </span>
              <h3 className="mt-3 font-serif text-lg font-semibold text-ink">
                No readable text stored
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-ink-soft">
                EPUB uploads and some scanned PDFs do not produce readable text,
                so Lumen cannot use this book for notes yet. Add a digital PDF
                version to make it usable.
              </p>
              <Link
                href={`/modules/${activeModule.id}/books/new`}
                className="btn-secondary btn-sm mt-4"
              >
                <BookOpen className="size-3.5" />
                Add a readable copy
              </Link>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="card p-5">
            <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
              Book details
            </h2>
            <dl className="mt-4 space-y-3 text-[12px]">
              {[
                { label: "Module", value: `${activeModule.code} — ${activeModule.title}` },
                { label: "Author(s)", value: book.authors },
                { label: "Edition", value: book.edition || "Not specified" },
                { label: "Year", value: book.year > 0 ? String(book.year) : "Not specified" },
                { label: "Pages", value: book.pages > 0 ? formatCount(book.pages) : "Unknown" },
                { label: "File", value: book.fileName || "Text only" },
                { label: "File size", value: formatSize(book.sizeBytes) },
                { label: "Text stored", value: book.textChars > 0 ? `${formatCount(book.textChars)} characters` : "None" },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-ink-faint">{row.label}</dt>
                  <dd className="min-w-0 text-right font-medium text-ink-soft">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-forest/10 bg-forest-soft/60 p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-surface text-forest shadow-sm">
              <BookOpen className="size-4" />
            </span>
            <h2 className="mt-3 font-serif text-lg font-semibold tracking-tight text-forest-deep">
              Used by every note
            </h2>
            <p className="mt-1.5 text-[12px] leading-5 text-forest/75">
              This book stays attached to {activeModule.code} and grounds future
              notes until you remove it. Removing a book does not delete notes
              that were already generated.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
