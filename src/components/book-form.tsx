"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  Info,
  LoaderCircle,
  Lock,
  UploadCloud,
} from "lucide-react";
import { UploadDropzone } from "@/components/upload-dropzone";
import { extractPdfText, hasUsableText, type PdfTextResult } from "@/lib/pdf-text";
import { createClient } from "@/lib/supabase/client";
import type { Module } from "@/lib/data";

const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
const MAX_EXTRACT_BYTES = 150 * 1024 * 1024;

type SaveStage = "idle" | "reading" | "uploading" | "saving";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPdfFile(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function isEpubFile(file: File) {
  return (
    file.type === "application/epub+zip" ||
    file.name.toLowerCase().endsWith(".epub")
  );
}

export function BookForm({ module }: { module: Module }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [authors, setAuthors] = useState("");
  const [edition, setEdition] = useState("");
  const [year, setYear] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<SaveStage>("idle");
  const [pageProgress, setPageProgress] = useState<{
    page: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const saving = stage !== "idle";
  const canSave = title.trim().length > 0 && !saving;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;

    const parsedYear = year ? Number(year) : null;
    if (parsedYear !== null && (parsedYear < 1000 || parsedYear > 2100)) {
      setError("Enter a four-digit publication year (1000–2100).");
      return;
    }

    const isPdf = file ? isPdfFile(file) : false;
    const isEpub = file ? isEpubFile(file) : false;

    if (file && !isPdf && !isEpub) {
      setError("Choose a PDF or EPUB file.");
      return;
    }

    if (file && isEpub && file.size > MAX_UPLOAD_BYTES) {
      setError(
        `EPUB files over ${formatSize(MAX_UPLOAD_BYTES)} can't be uploaded. Split or compress the book, or use a PDF so Lumen can store its text.`
      );
      return;
    }

    if (file && isPdf && file.size > MAX_EXTRACT_BYTES) {
      setError(
        `This PDF is ${formatSize(file.size)}. Browser text extraction works best up to ${formatSize(MAX_EXTRACT_BYTES)} — split the book into chapters and add them as separate books.`
      );
      return;
    }

    setError(null);
    setPageProgress(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/");
      return;
    }

    // Trial plan limit (also enforced in DB when migration is applied).
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan")
      .eq("id", user.id)
      .maybeSingle();
    const plan = profile?.plan === "full" ? "full" : "trial";
    if (plan !== "full") {
      const { count } = await supabase
        .from("refer_books")
        .select("id", { count: "exact", head: true })
        .eq("module_id", module.id);
      if ((count ?? 0) >= 1) {
        setError(
          "Trial limit reached: you can add only 1 reference book for this module. Contact the administrator to upgrade your plan: +94 71 173 5584"
        );
        return;
      }
    }

    const uploadedPaths: string[] = [];
    const fileFields: {
      file_path?: string;
      file_name?: string;
      mime_type?: string | null;
      size_bytes?: number;
      text_path?: string;
      text_chars?: number;
    } = {};

    try {
      if (file && isPdf) {
        setStage("reading");
        setPageProgress({ page: 0, total: 0 });

        let result: PdfTextResult;
        try {
          result = await extractPdfText(file, (page, total) =>
            setPageProgress({ page, total })
          );
        } catch {
          throw new Error(
            "We couldn't read this PDF. It may be password-protected or damaged. Try another copy of the book."
          );
        }

        if (!hasUsableText(result)) {
          throw new Error(
            "This PDF has no selectable text — it looks like a scan, so there is nothing to store. Split or compress it, or upload an OCR'd copy."
          );
        }

        setStage("uploading");
        const baseName =
          file.name
            .replace(/\.pdf$/i, "")
            .replace(/[^a-zA-Z0-9._-]/g, "_")
            .slice(0, 80) || "book";
        const textPath = `${user.id}/${crypto.randomUUID()}-${baseName}.txt`;
        const { error: textError } = await supabase.storage
          .from("reference-books")
          .upload(textPath, new Blob([result.text], { type: "text/plain" }), {
            contentType: "text/plain",
            upsert: false,
          });

        if (textError) {
          throw new Error(`Could not save the book text: ${textError.message}`);
        }

        uploadedPaths.push(textPath);
        fileFields.text_path = textPath;
        fileFields.text_chars = result.characters;
      }

      if (file) {
        fileFields.file_name = file.name;
        fileFields.mime_type = file.type || null;
        fileFields.size_bytes = file.size;

        // Files at or under the bucket limit keep their original upload too.
        // Larger PDFs are represented by their extracted text only.
        if (file.size <= MAX_UPLOAD_BYTES) {
          setStage("uploading");
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
          const { error: uploadError } = await supabase.storage
            .from("reference-books")
            .upload(path, file, {
              contentType: file.type || undefined,
              upsert: false,
            });

          if (uploadError) {
            throw new Error(
              `Could not upload the book file: ${uploadError.message}`
            );
          }

          uploadedPaths.push(path);
          fileFields.file_path = path;
        }
      }

      setStage("saving");
      const { error: insertError } = await supabase.from("refer_books").insert({
        module_id: module.id,
        title: title.trim(),
        authors: authors.trim(),
        edition: edition.trim() || null,
        year: parsedYear,
        ...fileFields,
      });

      if (insertError) throw new Error(insertError.message);

      router.push(`/modules/${module.id}`);
      router.refresh();
    } catch (caught) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from("reference-books").remove(uploadedPaths);
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Something went wrong while adding the book."
      );
      setStage("idle");
      setPageProgress(null);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <p className="eyebrow">Book details</p>
            <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink">
              Add a reference book
            </h2>
          </div>

          <fieldset disabled={saving} className="space-y-5 px-5 py-5 sm:px-6">
            <div>
              <label htmlFor="book-title" className="label">
                Book title <span className="text-clay">*</span>
              </label>
              <input
                id="book-title"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="field"
                placeholder="e.g. Ethics for the Information Age"
              />
            </div>

            <div>
              <label htmlFor="book-authors" className="label">
                Author(s)
              </label>
              <input
                id="book-authors"
                value={authors}
                onChange={(event) => setAuthors(event.target.value)}
                className="field"
                placeholder="e.g. Michael J. Quinn"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
              <div>
                <label htmlFor="book-edition" className="label">
                  Edition
                </label>
                <input
                  id="book-edition"
                  value={edition}
                  onChange={(event) => setEdition(event.target.value)}
                  className="field"
                  placeholder="e.g. 8th edition"
                />
              </div>
              <div>
                <label htmlFor="book-year" className="label">
                  Year
                </label>
                <input
                  id="book-year"
                  inputMode="numeric"
                  value={year}
                  onChange={(event) => setYear(event.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="field"
                  placeholder="2020"
                />
              </div>
            </div>

            <div>
              <span className="label">Book file</span>
              <UploadDropzone
                label="Upload reference book file"
                accept=".pdf,.epub"
                hint="PDF or EPUB · large PDFs stored as text"
                file={file}
                onFile={setFile}
              />
              <p className="mt-2 text-[11px] leading-5 text-ink-faint">
                {file
                  ? file.size > MAX_UPLOAD_BYTES && isPdfFile(file)
                    ? `${formatSize(file.size)} — over the upload limit, so Lumen will store this book as extracted text.`
                    : `${formatSize(file.size)} selected.`
                  : "Digital PDFs are read into text for grounding. The original file is kept when it fits under 40 MB."}
              </p>
              {stage === "reading" && (
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-forest/15 bg-forest-soft/50 px-3 py-2 text-[11px] text-forest-deep">
                  <LoaderCircle className="size-3.5 shrink-0 animate-spin" />
                  {pageProgress?.total
                    ? `Reading the book… page ${pageProgress.page} of ${pageProgress.total}`
                    : "Opening the PDF…"}
                </div>
              )}
              {stage === "uploading" && (
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-forest/15 bg-forest-soft/50 px-3 py-2 text-[11px] text-forest-deep">
                  <LoaderCircle className="size-3.5 shrink-0 animate-spin" />
                  Uploading the book…
                </div>
              )}
            </div>

            <div className="flex gap-2.5 rounded-xl border border-line bg-surface-2/60 p-3.5">
              <Info className="mt-0.5 size-3.5 shrink-0 text-ink-faint" />
              <p className="text-[11px] leading-5 text-ink-soft">
                Upload the official or recommended edition where possible.
                Page references in your notes will match this file.
              </p>
            </div>
          </fieldset>

          {error && (
            <div
              role="alert"
              className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-clay/20 bg-clay-soft/60 px-3.5 py-3 sm:mx-6"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" />
              <p className="text-[12px] leading-5 text-clay">{error}</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-line bg-surface-2/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <Link
              href={`/modules/${module.id}`}
              className="btn-ghost justify-center"
            >
              <ArrowLeft className="size-4" />
              Cancel
            </Link>
            <button type="submit" disabled={!canSave} className="btn-primary">
              {saving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  {stage === "reading"
                    ? pageProgress?.total
                      ? `Reading PDF… ${pageProgress.page}/${pageProgress.total}`
                      : "Reading PDF…"
                    : stage === "uploading"
                      ? "Uploading…"
                      : "Adding book…"}
                </>
              ) : (
                <>
                  <BookMarked className="size-4" />
                  Add to module
                </>
              )}
            </button>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-forest/10 bg-forest-soft/70 p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-surface text-forest shadow-sm">
              <Lock className="size-4" />
            </span>
            <h2 className="mt-3 font-serif text-lg font-semibold tracking-tight text-forest-deep">
              Books power every note
            </h2>
            <p className="mt-1.5 text-[12px] leading-5 text-forest/75">
              Lumen will only generate notes for a module after at least one
              reference book is available.
            </p>
            <ul className="mt-4 space-y-2.5">
              {[
                "Persistent for this module all semester",
                "Used to fill gaps when only a summary is given",
                "Cited with page references in the full note",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-[11.5px] leading-5 text-forest-deep"
                >
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-forest" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-4">
            <p className="eyebrow">Adding to</p>
            <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 p-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-surface text-forest shadow-sm">
                <UploadCloud className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-ink">{module.title}</p>
                <p className="text-[10.5px] text-ink-faint">
                  {module.code} · Semester {module.semester}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[10.5px] leading-4.5 text-ink-faint">
              This book will be available to every note generated in this
              module — not just today&apos;s.
            </p>
          </section>
        </aside>
      </div>
    </form>
  );
}
