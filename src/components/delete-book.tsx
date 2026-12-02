"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, LoaderCircle, Trash2, X } from "lucide-react";

export function DeleteBookButton({
  bookId,
  moduleId,
  title,
}: {
  bookId: string;
  moduleId: string;
  title: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function removeBook() {
    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/books/${bookId}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "Lumen could not remove this book.");
      }

      router.push(`/modules/${moduleId}`);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Lumen could not remove this book."
      );
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="btn-secondary btn-sm text-clay hover:border-clay/30 hover:bg-clay-soft/50"
      >
        <Trash2 className="size-3.5" />
        Remove
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-book-title"
        >
          <button
            type="button"
            onClick={() => (deleting ? null : setOpen(false))}
            className="absolute inset-0 cursor-default bg-ink/40 backdrop-blur-[2px]"
            aria-label="Close remove book dialog"
          />

          <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-[0_24px_70px_-24px_rgba(29,42,36,0.45)]">
            <div className="flex items-start justify-between gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-clay">
                <Trash2 className="size-4.5" />
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={deleting}
                className="icon-btn"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <h2
              id="remove-book-title"
              className="mt-3 font-serif text-xl font-semibold tracking-tight text-ink"
            >
              Remove this book?
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-5.5 text-ink-soft">
              <span className="font-medium text-ink">{title}</span> will be
              detached from this module and its stored file deleted. Notes that
              were already generated stay in your library.
            </p>

            {error ? (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3 py-2.5"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-clay" />
                <p className="text-[11px] leading-4.5 text-clay">{error}</p>
              </div>
            ) : null}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={deleting}
                className="btn-secondary"
              >
                Keep book
              </button>
              <button
                type="button"
                onClick={removeBook}
                disabled={deleting}
                className="btn inline-flex items-center justify-center gap-2 rounded-xl bg-clay px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#9c4726] disabled:pointer-events-none disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Removing…
                  </>
                ) : (
                  <>
                    <Trash2 className="size-4" />
                    Remove book
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
