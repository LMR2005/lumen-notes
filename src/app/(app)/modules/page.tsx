import Link from "next/link";
import { headers } from "next/headers";
import {
  AlignLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CalendarDays,
  FileText,
  LayoutGrid,
  Plus,
  Presentation,
} from "lucide-react";
import { ModuleCard } from "@/components/module-card";
import { accentStyles } from "@/lib/accents";
import { getDashboardGreeting } from "@/lib/greeting";
import { getModules, getNotes, requireUser } from "@/lib/supabase/queries";

export const instant = false;

export default async function ModulesPage() {
  const requestHeaders = await headers();
  const user = await requireUser();
  const [modules, notes] = await Promise.all([
    getModules(user.id),
    getNotes(user.id),
  ]);
  const { greeting, dateLabel } = getDashboardGreeting(
    new Date(),
    requestHeaders.get("x-vercel-ip-timezone")
  );

  const booksCount = modules.reduce((total, item) => total + item.bookCount, 0);
  const modulesWithBooks = modules.filter((item) => item.bookCount > 0).length;
  const recentNotes = notes.slice(0, 4);
  const upcoming = modules
    .filter((item) => item.nextSession !== "Not scheduled")
    .slice(0, 3);
  const moduleById = new Map(modules.map((item) => [item.id, item]));

  return (
    <div className="animate-rise">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">{dateLabel}</p>
          <h1 className="mt-2.5 font-serif text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
            {greeting}, {user.firstName}.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            {modules.length === 0
              ? "Create your first module, add its reference books, then turn each lecture into study notes."
              : "Open a module to add today's lecture notes. Everything stays grounded in your module books."}
          </p>
        </div>
        <Link href="/modules/new" className="btn-primary shrink-0">
          <Plus className="size-4" />
          New module
        </Link>
      </header>

      <section className="card mt-8 grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="flex items-center gap-4 p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-forest-soft text-forest">
            <LayoutGrid className="size-[18px]" strokeWidth={1.9} />
          </span>
          <div>
            <p className="font-serif text-2xl font-semibold leading-none text-ink">
              {modules.length}
            </p>
            <p className="mt-1.5 text-[12px] text-ink-soft">
              Modules this semester
            </p>
          </div>
          <span className="ml-auto hidden text-[10px] font-medium text-ink-faint lg:block">
            Semester {user.semester}
          </span>
        </div>
        <div className="flex items-center gap-4 p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-clay-soft text-clay">
            <BookOpen className="size-[18px]" strokeWidth={1.9} />
          </span>
          <div>
            <p className="font-serif text-2xl font-semibold leading-none text-ink">
              {booksCount}
            </p>
            <p className="mt-1.5 text-[12px] text-ink-soft">
              Reference books linked
            </p>
          </div>
          <span className="ml-auto hidden text-[10px] font-medium text-ink-faint lg:block">
            {modulesWithBooks} of {modules.length} modules
          </span>
        </div>
        <div className="flex items-center gap-4 p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-ocean-soft text-ocean">
            <FileText className="size-[18px]" strokeWidth={1.9} />
          </span>
          <div>
            <p className="font-serif text-2xl font-semibold leading-none text-ink">
              {notes.length}
            </p>
            <p className="mt-1.5 text-[12px] text-ink-soft">
              Notes generated
            </p>
          </div>
          <span className="ml-auto hidden text-[10px] font-medium text-ink-faint lg:block">
            {notes.length === 0
              ? "None yet"
              : `${modules.filter((item) => item.noteCount > 0).length} modules`}
          </span>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Your modules
            </h2>
            <p className="mt-1 text-[13px] text-ink-soft">
              Open a module to work on today&apos;s lecture or manage its books.
            </p>
          </div>
          {modules.length > 0 && modulesWithBooks < modules.length && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clay-soft px-3 py-1.5 text-[11px] font-medium text-clay">
              <span className="size-1.5 rounded-full bg-clay" />
              {modules.length - modulesWithBooks} module
              {modules.length - modulesWithBooks === 1 ? "" : "s"} needs a book
            </span>
          )}
        </div>

        {modules.length === 0 ? (
          <div className="card mt-4 px-6 py-14 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
              <LayoutGrid className="size-5" />
            </span>
            <h3 className="mt-3 font-serif text-xl font-semibold text-ink">
              No modules yet
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-ink-soft">
              Start with a course you&apos;re taking this semester. You&apos;ll add
              its reference books next.
            </p>
            <Link href="/modules/new" className="btn-primary mt-5">
              <Plus className="size-4" />
              Create your first module
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {modules.map((item) => (
              <ModuleCard key={item.id} module={item} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="font-serif text-xl font-semibold tracking-tight text-ink">
                Recent notes
              </h2>
              <p className="mt-0.5 text-[11px] text-ink-faint">
                Last generated study material
              </p>
            </div>
            <Link
              href="/library"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-forest hover:underline"
            >
              Note library
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {recentNotes.length > 0 ? (
            <div className="divide-y divide-line">
              {recentNotes.map((note) => {
                const noteModule = moduleById.get(note.moduleId);
                if (!noteModule) return null;
                const styles = accentStyles[noteModule.accent];
                return (
                  <Link
                    key={note.id}
                    href={`/modules/${noteModule.id}/notes/${note.id}`}
                    className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2"
                  >
                    <span className={`size-2 shrink-0 rounded-full ${styles.dot}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink group-hover:text-forest-deep">
                        {note.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                        {noteModule.code} · {note.lectureDate}
                      </p>
                    </div>
                    <div className="hidden items-center gap-1.5 sm:flex">
                      {note.slidesName && (
                        <span
                          className="flex size-6 items-center justify-center rounded-md bg-surface-2 text-ink-faint"
                          title="Slides provided"
                        >
                          <Presentation className="size-3.5" />
                        </span>
                      )}
                      {note.summaryProvided && (
                        <span
                          className="flex size-6 items-center justify-center rounded-md bg-surface-2 text-ink-faint"
                          title="Summary provided"
                        >
                          <AlignLeft className="size-3.5" />
                        </span>
                      )}
                      <span className="ml-1 inline-flex items-center gap-1 text-[10px] text-ink-faint">
                        <BookOpen className="size-3" />
                        {note.bookIds.length}
                      </span>
                    </div>
                    <ArrowRight className="size-3.5 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-forest" />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="px-5 py-12 text-center">
              <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
                <FileText className="size-4.5" />
              </span>
              <p className="mt-3 text-[12.5px] font-medium text-ink">
                No notes generated yet
              </p>
              <p className="mx-auto mt-1 max-w-xs text-[11px] leading-5 text-ink-soft">
                Add a book to a module, then generate your first set of notes
                from a lecture.
              </p>
            </div>
          )}

          <div className="border-t border-line bg-surface-2/50 px-5 py-3">
            <p className="text-[11px] text-ink-faint">
              Showing {recentNotes.length} of {notes.length} notes across your modules.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold tracking-tight text-ink">
                This week
              </h2>
              <CalendarDays className="size-4 text-ink-faint" />
            </div>
            {upcoming.length > 0 ? (
              <div className="mt-4 space-y-3">
                {upcoming.map((item) => {
                  const styles = accentStyles[item.accent];
                  return (
                    <Link
                      key={item.id}
                      href={`/modules/${item.id}`}
                      className="group flex items-start gap-3 rounded-xl border border-transparent px-1 py-1 transition-colors hover:border-line hover:bg-surface-2"
                    >
                      <div className="mt-0.5 flex w-12 shrink-0 flex-col items-center rounded-lg border border-line bg-surface-2 px-1 py-1.5 text-center">
                        <span className="text-[9px] font-semibold uppercase tracking-wide text-ink-faint">
                          Next
                        </span>
                        <span className="mt-0.5 text-[9.5px] font-medium leading-tight text-ink">
                          {item.nextSession}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
                          <span className={`size-1.5 rounded-full ${styles.dot}`} />
                          {item.code}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] font-medium text-ink group-hover:text-forest-deep">
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                          Semester {item.semester}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-line bg-surface-2/60 px-3.5 py-4 text-[11.5px] leading-5 text-ink-soft">
                No upcoming sessions yet. Add a next session to a module to see
                it here.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-forest/10 bg-forest-soft/70 p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-surface text-forest shadow-sm">
              <BookOpenCheck className="size-4" />
            </span>
            <h3 className="mt-3 font-serif text-lg font-semibold tracking-tight text-forest-deep">
              Every note has a source.
            </h3>
            <p className="mt-1.5 text-[12px] leading-5 text-forest/75">
              Lumen only writes from the books attached to a module. Add a book
              once — it stays available for every lecture this semester.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
