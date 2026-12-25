/**
 * Server-side text extraction for slide PDFs that are too large to send to the
 * AI as a file. Page markers let the split-lecture helper keep part boundaries
 * aligned with the original deck.
 */

const MAX_EXTRACTED_CHARS = 100_000;

export async function extractPdfSlidesText(data: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({ data });

  try {
    const document = await loadingTask.promise;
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
      page.cleanup();
    }

    if (characters < 200) {
      throw new Error(
        "This slide PDF has no readable text. Export a smaller PDF (under 12 MB) or a PPTX with text so Lumen can split it into notes."
      );
    }

    let text = pages.join("\n\n");
    if (text.length > MAX_EXTRACTED_CHARS) {
      text = `${text.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Slide text truncated]`;
    }
    return text;
  } finally {
    await loadingTask.destroy();
  }
}
