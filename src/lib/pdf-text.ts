/**
 * Extracts selectable text from a PDF in the browser, so a book that is too
 * large to upload can still be stored as compact text for note grounding.
 *
 * The text is page-marked (`--- Page N ---`) to keep citation references
 * meaningful once the note-generation pipeline starts using it.
 */
export type PdfTextResult = {
  text: string;
  pages: number;
  characters: number;
};

const MIN_USABLE_CHARACTERS = 200;

export async function extractPdfText(
  file: File,
  onProgress?: (page: number, total: number) => void
): Promise<PdfTextResult> {
  const pdfjs = await import("pdfjs-dist");

  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  const document = await loadingTask.promise;

  try {
    const pages: string[] = [];
    let characters = 0;

    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/[ \t]+/g, " ")
        .trim();

      if (pageText) {
        characters += pageText.length;
        pages.push(`--- Page ${pageNumber} ---\n${pageText}`);
      }

      onProgress?.(pageNumber, document.numPages);
      page.cleanup();
    }

    return {
      text: pages.join("\n\n"),
      pages: document.numPages,
      characters,
    };
  } finally {
    await loadingTask.destroy();
  }
}

/** A scan has no text layer; uploading it as text would store nothing useful. */
export function hasUsableText(result: PdfTextResult) {
  return result.characters >= MIN_USABLE_CHARACTERS;
}
