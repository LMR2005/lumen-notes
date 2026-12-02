import Link from "next/link";
import { ArrowUpRight, BookOpen, FileText, TriangleAlert } from "lucide-react";
import { accentStyles } from "@/lib/accents";
import type { ModuleWithCounts } from "@/lib/data";

export function ModuleCard({ module }: { module: ModuleWithCounts }) {
  const styles = accentStyles[module.accent];
  const bookCount = module.bookCount;
  const noteCount = module.noteCount;
  const needsBooks = bookCount === 0;

  return (
    <Link
      href={`/modules/${module.id}`}
      className="group card relative flex flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_14px_35px_-24px_rgba(29,42,36,0.45)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-forest/15"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-2">
          <span className={`h-5 w-1 rounded-full ${styles.bar}`} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
            {module.code}
          </span>
        </span>
        <span className="text-[11px] text-ink-faint">
          Semester {module.semester}
        </span>
      </div>

      <h3 className="mt-4 font-serif text-[22px] font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-forest-deep">
        {module.title}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-[13px] leading-6 text-ink-soft">
        {module.description}
      </p>

      <div className="mt-auto pt-5">
        {needsBooks && (
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-clay-soft px-2 py-1 text-[11px] font-medium text-clay">
            <TriangleAlert className="size-3" />
            Add a reference book to unlock notes
          </p>
        )}
        <div className="flex items-center justify-between border-t border-line pt-3.5">
          <div className="flex items-center gap-3.5 text-[11px] text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3.5 text-ink-faint" />
              {bookCount} {bookCount === 1 ? "book" : "books"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="size-3.5 text-ink-faint" />
              {noteCount} {noteCount === 1 ? "note" : "notes"}
            </span>
            <span className="hidden text-ink-faint sm:inline">· {module.updatedAt}</span>
          </div>
          <span className="flex size-7 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-soft transition-all duration-200 group-hover:border-forest group-hover:bg-forest group-hover:text-white">
            <ArrowUpRight className="size-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
