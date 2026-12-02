import { strFromU8, unzipSync } from "fflate";

const MAX_EXTRACTED_CHARS = 60_000;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, decimal: string) =>
      String.fromCodePoint(Number.parseInt(decimal, 10))
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name] ?? match);
}

function xmlToText(xml: string) {
  const parts: string[] = [];

  for (const match of xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)) {
    const value = decodeEntities(match[1] ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (value) parts.push(value);
  }

  return parts.join(" ").trim();
}

function numberedFiles(files: Record<string, Uint8Array>, pattern: RegExp) {
  return Object.keys(files)
    .map((name) => {
      const match = pattern.exec(name);
      return match ? { name, index: Number(match[1]) } : null;
    })
    .filter((entry): entry is { name: string; index: number } => entry !== null)
    .sort((a, b) => a.index - b.index);
}

/**
 * Reads text out of a PPTX deck (slide text plus speaker notes) entirely on the
 * server. Legacy binary `.ppt` files are not supported — students should
 * export the deck as PDF or PPTX.
 */
export function extractPptxText(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>;

  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error(
      "This slides file could not be opened. Re-export it as PDF or PPTX and try again."
    );
  }

  const slides = numberedFiles(files, /^ppt\/slides\/slide(\d+)\.xml$/);
  const notes = numberedFiles(files, /^ppt\/notesSlides\/notesSlide(\d+)\.xml$/);

  if (slides.length === 0) {
    throw new Error(
      "This PPTX file does not contain any slides Lumen can read. Re-export it and try again."
    );
  }

  const sections: string[] = [];

  for (const slide of slides) {
    const text = xmlToText(strFromU8(files[slide.name]));
    if (text) sections.push(`[Slide ${slide.index}]\n${text}`);
  }

  const noteSections: string[] = [];

  for (const note of notes) {
    const text = xmlToText(strFromU8(files[note.name]));
    if (text) noteSections.push(`[Speaker notes ${note.index}]\n${text}`);
  }

  let combined = sections.join("\n\n");
  if (noteSections.length > 0) {
    combined += `\n\nSPEAKER NOTES\n\n${noteSections.join("\n\n")}`;
  }

  if (!combined.trim()) {
    throw new Error(
      "The slides in this deck are images only, so there is no text to read. Add a written summary or export a text-based PDF."
    );
  }

  if (combined.length > MAX_EXTRACTED_CHARS) {
    combined = `${combined.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Slides text truncated]`;
  }

  return combined;
}
