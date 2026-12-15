import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, ChevronRight, FileText, Sparkles } from "lucide-react";
import { BookCover } from "@/components/book-cover";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { NoteInputSummary, NoteReader } from "@/components/note-reader";
import { getCitationsForNote } from "@/lib/data";
import {
  getBooks,
  getModule,
  getNote,
  getNoteParts,
  getNotes,
  requireUser,
} from "@/lib/supabase/queries";

export const instant = false;

export const metadata = { title: "Note — Lumen" };

export default async function NotePage({
  params,
}: {
  params: Promise<{ moduleId: string; noteId: string }>;
}) {
  const { moduleId, noteId } = await params;
  const user = await requireUser();
  const activeModule = await getModule(user.id, moduleId);

  if (!activeModule) notFound();

  const [note, moduleBooks, moduleNotes] = await Promise.all([
    getNote(user.id, moduleId, noteId),
    getBooks(moduleId),
    getNotes(user.id, moduleId),
  ]);

  if (!note) notFound();

  const partNotes =
    note.partGroupId && note.partCount > 1
      ? await getNoteParts(user.id, moduleId, note.partGroupId)
      : [];
  const partLinks = partNotes.map((part) => ({
    id: part.id,
    partNumber: part.partNumber,
    partCount: part.partCount,
    title: part.title,
  }));
  const linkedIds = new Set(partLinks.map((part) => part.id));

  const noteBooks = moduleBooks.filter((book) => note.bookIds.includes(book.id));
  const citations = getCitationsForNote(note);
  const otherNotes = moduleNotes
    .filter((item) => item.id !== note.id && !linkedIds.has(item.id))
    .slice(0, 2);

  const sourcesCard = (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
        <div>
          <p className="eyebrow">Grounding</p>
          <h2 className="mt-0.5 font-serif text-lg font-semibold tracking-tight text-ink">
            Sources in this note
          </h2>
        </div>
        <span className="flex size-7 items-center justify-center rounded-full bg-forest-soft text-[10px] font-semibold text-forest">
          {noteBooks.length}
        </span>
      </div>
      <div className="divide-y divide-line">
        {noteBooks.map((book) => (
          <Link
            key={book.id}
            href={`/modules/${moduleId}/books/${book.id}`}
            className="group flex gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
          >
            <BookCover title={book.title} accent="forest" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[11.5px] font-medium leading-4 text-ink group-hover:text-forest-deep">
                {book.title}
              </p>
              <p className="mt-0.5 truncate text-[9.5px] text-ink-faint">
                {book.authors}
              </p>
              <p className="mt-1 text-[9px] text-ink-faint">
                {book.edition} · {book.year}
              </p>
            </div>
            <ChevronRight className="mt-1 size-3.5 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-forest" />
          </Link>
        ))}
      </div>
      <p className="border-t border-line px-4 py-2.5 text-[9.5px] leading-4 text-ink-faint">
        Only this module&apos;s reference books were used to generate the note.
      </p>
    </section>
  );

  const inputCard = (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
          Input used
        </h2>
        <Sparkles className="size-3.5 text-forest" />
      </div>
      <div className="mt-3">
        <NoteInputSummary note={note} />
      </div>
    </section>
  );

  const moreNotesCard = (
    <section className="card overflow-hidden">
      <div className="border-b border-line px-4 py-3.5">
        <h2 className="font-serif text-lg font-semibold tracking-tight text-ink">
          More in this module
        </h2>
      </div>
      {otherNotes.length > 0 ? (
        <div className="divide-y divide-line">
          {otherNotes.map((item) => (
            <Link
              key={item.id}
              href={`/modules/${moduleId}/notes/${item.id}`}
              className="group flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-surface-2"
            >
              <FileText className="mt-0.5 size-3.5 shrink-0 text-ink-faint" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[11.5px] font-medium leading-4 text-ink group-hover:text-forest-deep">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[9.5px] text-ink-faint">
                  {item.lectureDate} · {item.readMinutes} min
                </p>
              </div>
              <ArrowRight className="mt-0.5 size-3 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      ) : (
        <p className="px-4 py-5 text-[10.5px] text-ink-faint">
          This is the only note in the module so far.
        </p>
      )}
      <div className="border-t border-line p-3">
        <Link
          href={`/modules/${moduleId}/generate`}
          className="btn-secondary btn-sm w-full"
        >
          <Sparkles className="size-3.5" />
          Generate another note
        </Link>
      </div>
    </section>
  );

  return (
    <div className="animate-rise">
      <div className="print:hidden">
        <Breadcrumbs
          items={[
            { label: "Modules", href: "/modules" },
            { label: activeModule.title, href: `/modules/${activeModule.id}` },
            { label: note.title },
          ]}
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/modules/${activeModule.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium text-ink-soft transition-colors hover:text-forest"
        >
          <ArrowLeft className="size-3.5" />
          Back to {activeModule.code}
        </Link>
        <div className="flex items-center gap-2">
          <span className="chip">
            <BookOpen className="size-3 text-forest" />
            {noteBooks.length} sources
          </span>
          <Link
            href={`/modules/${activeModule.id}/generate`}
            className="btn-secondary btn-sm"
          >
            <Sparkles className="size-3.5" />
            New note
          </Link>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_296px]">
        <NoteReader
          note={note}
          module={activeModule}
          books={noteBooks}
          citations={citations}
          partLinks={partLinks}
        />

        <aside className="hidden space-y-4 xl:sticky xl:top-6 xl:block print:hidden">
          {sourcesCard}
          {inputCard}
          {moreNotesCard}
        </aside>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:hidden print:hidden">
        {sourcesCard}
        <div className="space-y-4">
          {inputCard}
          {moreNotesCard}
        </div>
      </div>
    </div>
  );
}
