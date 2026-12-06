import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlignLeft,
  ArrowRight,
  BookPlus,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  ImageIcon,
  Info,
  Lock,
  NotebookPen,
  Plus,
  Presentation,
  Sparkles,
} from "lucide-react";
import { BookCover } from "@/components/book-cover";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CombinedShortNote } from "@/components/combined-short-note";
import { accentStyles } from "@/lib/accents";
import {
  getBooks,
  getCombinedShortNotes,
  getModule,
  getNotes,
  requireUser,
} from "@/lib/supabase/queries";

export const instant = false;

export default async function ModulePage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  const user = await requireUser();
  const activeModule = await getModule(user.id, moduleId);

  if (!activeModule) notFound();

  const [moduleBooks, moduleNotes, combinedNotes] = await Promise.all([
    getBooks(moduleId),
    getNotes(user.id, moduleId),
    getCombinedShortNotes(user.id, moduleId).catch(() => []),
  ]);
  const styles = accentStyles[activeModule.accent];
  const hasBooks = moduleBooks.length > 0;
  const latestNote = moduleNotes[0];

  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[{ label: "Modules", href: "/modules" }, { label: activeModule.code }]}
      />

      <header className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full ${styles.soft} ${styles.text} px-2.5 py-1 text-[11px] font-semibold tracking-[0.08em]`}
            >
              <span className={`size-1.5 rounded-full ${styles.dot}`} />
              {activeModule.code}
            </span>
            <span className="chip">Semester {activeModule.semester}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-faint">
              <Clock3 className="size-3" />
              Next session {activeModule.nextSession}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-[36px] font-semibold leading-[1.1] tracking-tight text-ink sm:text-[42px]">
            {activeModule.title}
          </h1>
          <p className="mt-3 max-w-xl text-[14px] leading-6 text-ink-soft">
            {activeModule.description}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link href={`/modules/${activeModule.id}/books/new`} className="btn-secondary">
            <BookPlus className="size-4" />
            Add book
          </Link>
          {hasBooks ? (
            <Link href={`/modules/${activeModule.id}/generate`} className="btn-primary">
              <Sparkles className="size-4" />
              Generate notes
            </Link>
          ) : (
            <span
              className="btn-primary cursor-not-allowed opacity-45"
              aria-disabled="true"
              title="Add a reference book to enable note generation"
            >
              <Lock className="size-4" />
              Generate notes
            </span>
          )}
        </div>
      </header>

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_356px]">
        <div className="space-y-5">
          {hasBooks ? (
            <section className="card overflow-hidden">
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                <div className="flex gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-forest-soft text-forest">
                    <NotebookPen className="size-5" strokeWidth={1.9} />
                  </span>
                  <div>
                    <h2 className="font-serif text-[22px] font-semibold tracking-tight text-ink">
                      Start today&apos;s notes
                    </h2>
                    <p className="mt-1.5 max-w-md text-[13px] leading-6 text-ink-soft">
                      Add lecture slides, paste a short summary, or both. Lumen
                      fills the gaps from this module&apos;s reference books.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="chip">
                        <Presentation className="size-3 text-ink-faint" />
                        Slides optional
                      </span>
                      <span className="chip">
                        <AlignLeft className="size-3 text-ink-faint" />
                        Summary or slides
                      </span>
                      <span className="chip">
                        <BookOpen className="size-3 text-forest" />
                        Grounded in {moduleBooks.length} books
                      </span>
                    </div>
                  </div>
                </div>
                <Link
                  href={`/modules/${activeModule.id}/generate`}
                  className="btn-primary shrink-0"
                >
                  Add today&apos;s input
                  <ArrowRight className="size-4" />
                </Link>
              </div>
              {latestNote && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2/60 px-5 py-3 sm:px-6">
                  <p className="text-[11px] text-ink-faint">
                    Last generated{" "}
                    <span className="font-medium text-ink-soft">{latestNote.createdAt}</span>{" "}
                    · {latestNote.title}
                  </p>
                  <Link
                    href={`/modules/${activeModule.id}/notes/${latestNote.id}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-forest hover:underline"
                  >
                    Open note
                    <ChevronRight className="size-3" />
                  </Link>
                </div>
              )}
            </section>
          ) : (
            <section className="card border-clay/20 bg-clay-soft/30 p-5 sm:p-6">
              <div className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-clay shadow-sm">
                  <Lock className="size-5" strokeWidth={1.9} />
                </span>
                <div>
                  <h2 className="font-serif text-[22px] font-semibold tracking-tight text-ink">
                    Note generation is locked
                  </h2>
                  <p className="mt-1.5 max-w-lg text-[13px] leading-6 text-ink-soft">
                    Every note must be grounded in at least one reference book.
                    Add the course textbook or a recommended reading to unlock
                    daily note generation for this module.
                  </p>
                  <Link
                    href={`/modules/${activeModule.id}/books/new`}
                    className="btn-primary mt-4"
                  >
                    <BookPlus className="size-4" />
                    Add reference book
                  </Link>
                </div>
              </div>
            </section>
          )}

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="font-serif text-xl font-semibold tracking-tight text-ink">
                  Notes in this module
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-faint">
                  {moduleNotes.length} generated{" "}
                  {moduleNotes.length === 1 ? "note" : "notes"} · short notes are
                  saved as PNG images
                </p>
              </div>
              {moduleNotes.length > 0 && (
                <Link
                  href="/library"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-forest hover:underline"
                >
                  Library
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
            </div>

            {moduleNotes.length > 0 ? (
              <div className="divide-y divide-line">
                {moduleNotes.map((note) => (
                  <Link
                    key={note.id}
                    href={`/modules/${activeModule.id}/notes/${note.id}`}
                    className="group flex items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-2"
                  >
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-ink-faint transition-colors group-hover:bg-forest-soft group-hover:text-forest">
                      <FileText className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium text-ink group-hover:text-forest-deep">
                        {note.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[11.5px] text-ink-faint">
                        {note.subtitle}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-[10.5px] text-ink-faint">
                          {note.lectureDate}
                        </span>
                        <span className="size-1 rounded-full bg-line-strong" />
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-faint">
                          <BookOpen className="size-3" />
                          {note.bookIds.length} sources
                        </span>
                        {note.slidesName && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-faint">
                            <Presentation className="size-3" />
                            Slides
                          </span>
                        )}
                        {note.summaryProvided && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-faint">
                            <AlignLeft className="size-3" />
                            Summary
                          </span>
                        )}
                        {note.hasShortNoteImage && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] text-forest">
                            <ImageIcon className="size-3" />
                            Short note PNG
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="mt-1 size-4 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-forest" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="px-5 py-12 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
                  <FileText className="size-5" />
                </span>
                <h3 className="mt-3 font-serif text-lg font-semibold text-ink">
                  No notes yet
                </h3>
                <p className="mx-auto mt-1 max-w-xs text-[12px] leading-5 text-ink-soft">
                  Your first short note and full note will appear here after you
                  add a day&apos;s lecture input.
                </p>
              </div>
            )}
          </section>

          <CombinedShortNote
            module={activeModule}
            notes={moduleNotes}
            initialCombined={combinedNotes}
          />
        </div>

        <aside className="space-y-5">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <p className="eyebrow">Persistent sources</p>
                <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink">
                  Reference books
                </h2>
              </div>
              <span className="flex size-8 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-ink-soft">
                {moduleBooks.length}
              </span>
            </div>

            <div className="flex gap-2.5 border-b border-highlighter-strong/30 bg-highlighter/25 px-4 py-3">
              <Info className="mt-0.5 size-3.5 shrink-0 text-[#8a6a1f]" />
              <p className="text-[11px] leading-5 text-[#6f5718]">
                Notes can only be generated when at least one book is linked to
                this module.
              </p>
            </div>

            {moduleBooks.length > 0 ? (
              <div className="divide-y divide-line">
                {moduleBooks.map((book) => (
                  <div
                    key={book.id}
                    className="group flex gap-3.5 px-5 py-4 transition-colors hover:bg-surface-2/60"
                  >
                    <BookCover title={book.title} accent={activeModule.accent} />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/modules/${activeModule.id}/books/${book.id}`}
                        className="line-clamp-2 text-[12.5px] font-medium leading-5 text-ink transition-colors hover:text-forest"
                      >
                        {book.title}
                      </Link>
                      <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                        {book.authors}
                      </p>
                      <p className="mt-1 text-[10px] text-ink-faint">
                        {book.edition} · {book.year}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                            book.hasText
                              ? "bg-forest-soft text-forest"
                              : "bg-surface-2 text-ink-faint"
                          }`}
                        >
                          {book.hasText ? (
                            <CheckCircle2 className="size-2.5" />
                          ) : (
                            <FileText className="size-2.5" />
                          )}
                          {book.hasText ? "Readable" : "Text unavailable"}
                        </span>
                        <Link
                          href={`/modules/${activeModule.id}/books/${book.id}`}
                          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-ink-faint transition-colors hover:text-forest group-hover:text-forest"
                        >
                          View book
                          <ChevronRight className="size-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-9 text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
                  <BookOpen className="size-5" />
                </span>
                <p className="mt-3 text-[12.5px] font-medium text-ink">
                  No books linked yet
                </p>
                <p className="mx-auto mt-1 max-w-[220px] text-[11px] leading-5 text-ink-soft">
                  Add at least one reference book to unlock note generation.
                </p>
              </div>
            )}

            <div className="border-t border-line p-3">
              <Link
                href={`/modules/${activeModule.id}/books/new`}
                className="btn-secondary w-full"
              >
                <Plus className="size-4" />
                Add reference book
              </Link>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
              Module details
            </h2>
            <dl className="mt-4 space-y-3 text-[12px]">
              {[
                { label: "Course code", value: activeModule.code },
                { label: "Semester", value: `Semester ${activeModule.semester}` },
                { label: "Next session", value: activeModule.nextSession },
                { label: "Notes generated", value: String(moduleNotes.length) },
                { label: "Last activity", value: activeModule.updatedAt },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4">
                  <dt className="text-ink-faint">{row.label}</dt>
                  <dd className="text-right font-medium text-ink-soft">{row.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex gap-2 rounded-xl border border-line bg-surface-2/70 p-3">
              <BookOpen className="mt-0.5 size-3.5 shrink-0 text-forest" />
              <p className="text-[10.5px] leading-4 text-ink-soft">
                Books stay attached to this module and are reused for every
                future note.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
