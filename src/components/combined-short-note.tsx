"use client";

import { useState } from "react";
import Image from "next/image";
import {
  CalendarDays,
  Check,
  Download,
  ImageIcon,
  Layers,
  LoaderCircle,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { CombinedShortNote, Module, NoteSummary } from "@/lib/data";
import { formatRelativeTime } from "@/lib/format";

type CombinedItem = CombinedShortNote & { artSource?: string };

export function CombinedShortNote({
  module,
  notes,
  initialCombined,
}: {
  module: Module;
  notes: NoteSummary[];
  initialCombined: CombinedShortNote[];
}) {
  const [selected, setSelected] = useState<string[]>(() =>
    notes.slice(0, 2).map((note) => note.id)
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<CombinedItem[]>(initialCombined);
  const [deletingId, setDeletingId] = useState("");
  const [downloadedId, setDownloadedId] = useState("");

  const canCombine = notes.length >= 2;

  if (!canCombine && items.length === 0) return null;

  function toggle(noteId: string) {
    if (generating) return;
    setSelected((current) =>
      current.includes(noteId)
        ? current.filter((id) => id !== noteId)
        : current.length >= 8
          ? current
          : [...current, noteId]
    );
    setError("");
  }

  async function generate() {
    if (generating) return;
    if (selected.length < 2) {
      setError("Choose at least two notes to combine.");
      return;
    }

    setGenerating(true);
    setError("");

    try {
      const response = await fetch(
        `/api/modules/${module.id}/combined-short-note`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ noteIds: selected }),
        }
      );
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; item?: CombinedItem; error?: string }
        | null;

      if (!response.ok || !payload?.item) {
        throw new Error(payload?.error ?? "Lumen could not combine these notes.");
      }

      const item = payload.item;
      setItems((current) => [
        {
          ...item,
          createdAt: formatRelativeTime(item.createdAt),
        },
        ...current,
      ]);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Lumen could not combine these notes."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function remove(item: CombinedItem) {
    if (deletingId) return;
    if (!window.confirm("Delete this combined short note image? This cannot be undone.")) {
      return;
    }
    setDeletingId(item.id);
    setError("");
    try {
      const response = await fetch(`/api/combined-short-notes/${item.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? "Could not delete the combined note.");
      }
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not delete the combined note."
      );
    } finally {
      setDeletingId("");
    }
  }

  function markDownloaded(id: string) {
    setDownloadedId(id);
    window.setTimeout(() => setDownloadedId(""), 1600);
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-line px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plum-soft text-plum">
            <Layers className="size-5" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="font-serif text-xl font-semibold tracking-tight text-ink">
              Combine notes
            </h2>
            <p className="mt-1 max-w-lg text-[11.5px] leading-5 text-ink-soft">
              Choose two or more notes from {module.code} and Lumen will draw a
              single revision image that connects the lectures. Saved images can
              be downloaded or deleted any time.
            </p>
          </div>
        </div>
        <span className="chip shrink-0">
          <Sparkles className="size-3 text-plum" />
          {canCombine ? `${selected.length} selected` : `${items.length} saved`}
        </span>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div className="border-b border-line p-4 lg:border-b-0 lg:border-r">
          {canCombine ? (
            <>
              <fieldset>
            <legend className="sr-only">Notes to combine</legend>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                Notes in this module
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelected(notes.slice(0, 8).map((note) => note.id));
                  setError("");
                }}
                disabled={generating}
                className="text-[10px] font-medium text-forest hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                Select all
              </button>
            </div>

            <div className="mt-2.5 max-h-[290px] space-y-1.5 overflow-y-auto pr-1">
              {notes.map((note) => {
                const active = selected.includes(note.id);
                return (
                  <label
                    key={note.id}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 transition-colors ${
                      active
                        ? "border-plum/30 bg-plum-soft/35"
                        : "border-line bg-surface hover:bg-surface-2/60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggle(note.id)}
                      disabled={generating}
                      className="mt-0.5 size-3.5 accent-plum disabled:cursor-not-allowed"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[11.5px] font-medium leading-4 text-ink">
                        {note.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[9.5px] text-ink-faint">
                        <CalendarDays className="size-2.5" />
                        {note.lectureDate}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <button
            type="button"
            onClick={generate}
            disabled={generating || selected.length < 2}
            className="btn-primary mt-3 w-full disabled:cursor-not-allowed disabled:opacity-55"
          >
            {generating ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            {generating ? "Drawing combined image…" : "Create combined short note"}
          </button>

          {error ? (
            <p className="mt-2 rounded-lg border border-clay/25 bg-clay-soft/50 px-3 py-2 text-[10.5px] leading-4 text-clay">
              {error}
            </p>
          ) : null}

          <p className="mt-2 text-[9.5px] leading-4 text-ink-faint">
            The brief uses only the selected notes&apos; full content and is
            saved as a PNG image in this module.
          </p>
            </>
          ) : (
            <p className="text-[11.5px] leading-5 text-ink-soft">
              Add at least two notes to {module.code} before combining them. The
              saved combined images below can still be downloaded or deleted.
            </p>
          )}
        </div>

        <div className="min-w-0 p-4">
          {generating ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-plum-soft/20 px-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-plum text-white">
                <LoaderCircle className="size-5 animate-spin" />
              </span>
              <p className="mt-3 text-[12.5px] font-semibold text-ink">
                Drawing the combined short note…
              </p>
              <p className="mt-1 max-w-[42ch] text-[10.5px] leading-5 text-ink-soft">
                Lumen is reading the selected full notes, finding the through-line
                between them, and rendering one A4 PNG.
              </p>
            </div>
          ) : items.length > 0 ? (
            <div className="space-y-4">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-xl border border-line bg-surface"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/50 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold text-ink">
                        {item.title}
                      </p>
                      <p className="text-[9.5px] text-ink-faint">
                        {item.lectureCount} lectures · saved {item.createdAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={item.imageUrl}
                        download={item.imageName}
                        onClick={() => markDownloaded(item.id)}
                        className="btn-secondary btn-sm"
                      >
                        {downloadedId === item.id ? (
                          <Check className="size-3.5 text-forest" />
                        ) : (
                          <Download className="size-3.5" />
                        )}
                        {downloadedId === item.id ? "Saved" : "PNG"}
                      </a>
                      <button
                        type="button"
                        onClick={() => remove(item)}
                        disabled={deletingId === item.id}
                        className="btn-secondary btn-sm text-clay disabled:cursor-progress disabled:opacity-60"
                        title="Delete this combined short note image"
                      >
                        {deletingId === item.id ? (
                          <LoaderCircle className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>
                  <a
                    href={item.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block max-h-[460px] overflow-hidden bg-surface-2"
                  >
                    <Image
                      src={item.imageUrl}
                      alt={`Combined short note image for ${item.title}`}
                      width={1240}
                      height={1754}
                      unoptimized
                      className="h-auto w-full object-top"
                    />
                  </a>
                </article>
              ))}
            </div>
          ) : (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface-2/30 px-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
                <ImageIcon className="size-5" />
              </span>
              <p className="mt-3 text-[12.5px] font-semibold text-ink">
                One image, several lectures
              </p>
              <p className="mt-1 max-w-[38ch] text-[10.5px] leading-5 text-ink-soft">
                Select the notes on the left, then create a combined short note.
                It will be saved here as a downloadable PNG image.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
