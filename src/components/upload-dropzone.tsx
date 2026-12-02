"use client";

import { useRef, useState } from "react";
import { FileText, UploadCloud, X } from "lucide-react";

type UploadDropzoneProps = {
  accept: string;
  hint: string;
  file: File | null;
  onFile: (file: File | null) => void;
  label: string;
};

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadDropzone({
  accept,
  hint,
  file,
  onFile,
  label,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(files: FileList | null) {
    if (files?.[0]) onFile(files[0]);
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
        aria-label={label}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`group flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-forest/15 ${
          dragging
            ? "border-forest bg-forest-soft/60"
            : file
              ? "border-forest/30 bg-forest-soft/30 hover:border-forest/50"
              : "border-line-strong bg-surface-2/50 hover:border-forest/40 hover:bg-surface-2"
        }`}
      >
        {file ? (
          <span className="flex w-full items-center gap-3 text-left">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-forest shadow-sm">
              <FileText className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium text-ink">
                {file.name}
              </span>
              <span className="mt-0.5 block text-[10.5px] text-ink-faint">
                {formatSize(file.size)} · Click to replace
              </span>
            </span>
          </span>
        ) : (
          <>
            <span className="flex size-9 items-center justify-center rounded-full bg-surface text-ink-faint shadow-sm transition-colors group-hover:text-forest">
              <UploadCloud className="size-[18px]" />
            </span>
            <span className="mt-2.5 text-[12.5px] font-medium text-ink">
              Drop a file here, or browse
            </span>
            <span className="mt-1 text-[10.5px] text-ink-faint">{hint}</span>
          </>
        )}
      </button>
      {file && (
        <button
          type="button"
          onClick={() => onFile(null)}
          className="mt-2 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium text-ink-faint transition-colors hover:text-clay"
        >
          <X className="size-3" />
          Remove file
        </button>
      )}
    </div>
  );
}
