"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlignLeft,
  ArrowRight,
  BookOpen,
  FileText,
  Presentation,
  Search,
  SearchX,
  Sparkles,
  X,
} from "lucide-react";
import { accentStyles } from "@/lib/accents";
import type { Module, NoteSummary } from "@/lib/data";

export function LibraryList({
  modules,
  notes,
}: {
  modules: Module[];
  notes: NoteSummary[];
}) {
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return notes.filter((note) => {
      const noteModule = modules.find((item) => item.id === note.moduleId);
      if (!noteModule) return false;
      if (moduleFilter !== "all" && note.moduleId !== moduleFilter) return false;
      if (!normalized) return true;
      return (
        note.title.toLowerCase().includes(normalized) ||
        note.subtitle.toLowerCase().includes(normalized) ||
        noteModule.title.toLowerCase().includes(normalized) ||
        noteModule.code.toLowerCase().includes(normalized)
      );
    });
  }, [query, moduleFilter, modules, notes]);

  const filters = [
    { id: "all", label: "All modules", count: notes.length, dot: "bg-ink-faint" },
    ...modules.map((module) => ({
      id: module.id,
      label: module.code,
      count: notes.filter((note) => note.moduleId === module.id).length,
      dot: accentStyles[module.accent].dot,
    })),
  ];

  if (notes.length === 0) {
    return (
      <div className="card mt-7 px-6 py-16 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
          <Sparkles className="size-5" />
        </span>
        <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
          No notes yet
        </h2>
        <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-ink-soft">
          Notes you generate from a module&apos;s lectures will appear here, with
          both the one-page short note and the full detailed note.
        </p>
        <Link href="/modules" className="btn-primary mt-5">
          Go to your modules
          <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="card mt-7 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title, topic, or course code…"
              className="field pl-10 pr-10"
              aria-label="Search notes"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-faint hover:bg-surface-2 hover:text-ink"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {filters.map((filter) => {
              const active = moduleFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setModuleFilter(filter.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-forest/25 bg-forest-soft text-forest-deep"
                      : "border-line bg-surface text-ink-soft hover:bg-surface-2"
                  }`}
                  aria-pressed={active}
                >
                  <span className={`size-1.5 rounded-full ${filter.dot}`} />
                  {filter.label}
                  <span
                    className={`ml-0.5 rounded-full px-1.5 text-[9px] ${
                      active ? "bg-surface/70 text-forest" : "bg-surface-2 text-ink-faint"
                    }`}
                  >
                    {filter.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <p className="text-[11.5px] text-ink-faint">
          Showing <span className="font-medium text-ink-soft">{filtered.length}</span>{" "}
          {filtered.length === 1 ? "note" : "notes"}
          {moduleFilter !== "all" &&
            ` in ${modules.find((module) => module.id === moduleFilter)?.code}`}
        </p>
        <p className="hidden items-center gap-1.5 text-[10.5px] text-ink-faint sm:flex">
          <BookOpen className="size-3 text-forest" />
          All notes grounded in module books
        </p>
      </div>

      {filtered.length > 0 ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((note) => {
            const noteModule = modules.find((item) => item.id === note.moduleId);
            if (!noteModule) return null;
            const styles = accentStyles[noteModule.accent];
            return (
              <Link
                key={note.id}
                href={`/modules/${noteModule.id}/notes/${note.id}`}
                className="group card flex flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_14px_35px_-24px_rgba(29,42,36,0.45)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-forest/15"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full ${styles.soft} ${styles.text} px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.06em]`}
                  >
                    <span className={`size-1.5 rounded-full ${styles.dot}`} />
                    {noteModule.code}
                  </span>
                  <span className="text-[10px] text-ink-faint">
                    {note.lectureDate}
                  </span>
                </div>

                <h3 className="mt-3.5 font-serif text-[19px] font-semibold leading-snug tracking-tight text-ink transition-colors group-hover:text-forest-deep">
                  {note.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-5 text-ink-soft">
                  {note.subtitle}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-ink-faint">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="size-3" />
                    {note.bookIds.length} sources
                  </span>
                  {note.slidesName && (
                    <span className="inline-flex items-center gap-1">
                      <Presentation className="size-3" />
                      Slides
                    </span>
                  )}
                  {note.summaryProvided && (
                    <span className="inline-flex items-center gap-1">
                      <AlignLeft className="size-3" />
                      Summary
                    </span>
                  )}
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-line pt-3.5">
                  <span className="inline-flex items-center gap-1.5 text-[10px] text-ink-faint">
                    <FileText className="size-3" />
                    {note.hasShortNoteImage ? "Short note image + full note" : "Full note"}
                  </span>
                  <span className="flex size-7 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-soft transition-all group-hover:border-forest group-hover:bg-forest group-hover:text-white">
                    <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="card mt-3 px-6 py-16 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-line-strong bg-surface-2 text-ink-faint">
            <SearchX className="size-5" />
          </span>
          <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
            No notes match your search
          </h2>
          <p className="mx-auto mt-1 max-w-xs text-[12px] leading-5 text-ink-soft">
            Try a different keyword or switch back to all modules.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setModuleFilter("all");
            }}
            className="btn-secondary btn-sm mt-4"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
