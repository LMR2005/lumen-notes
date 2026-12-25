/**
 * Splits oversized lecture material into linked parts.
 *
 * The AI request has a token limit, but a lecture does not have a fixed page
 * limit. When the written summary or extracted slide text is too large, Lumen
 * packages it into several smaller requests and saves one note per part.
 */

export type LecturePart = {
  summary: string;
  slidesText: string;
  partNumber: number;
  partCount: number;
};

export type SplitLectureInput = {
  summary: string;
  slidesText: string;
  /** Maximum characters of lecture material per generated note. */
  maxChars: number;
  /** Safety cap on the number of notes created from one lecture input. */
  maxParts: number;
};

const MARKER = /^(?:\[Slide \d+\]|\[Speaker notes \d+\]|--- Page \d+ ---)$/;

/** Keeps slide/page markers intact so each part still reads like the deck. */
function splitByMarkers(text: string, maxChars: number): string[] | null {
  const lines = text.split(/\r?\n/);
  const units: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    if (MARKER.test(line.trim()) && current.some((item) => item.trim())) {
      units.push(current.join("\n").trim());
      current = [line.trim()];
    } else {
      current.push(line);
    }
  }
  if (current.some((item) => item.trim())) {
    units.push(current.join("\n").trim());
  }

  // A slide deck without recognisable markers is handled like ordinary prose.
  if (units.length < 2) return null;
  return packUnits(units, maxChars);
}

function splitByParagraphs(text: string, maxChars: number): string[] {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (paragraphs.length < 2) return splitBySentences(text, maxChars);
  return packUnits(paragraphs, maxChars);
}

function splitBySentences(text: string, maxChars: number): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (sentences.length < 2) return hardSplit(text, maxChars);
  return packUnits(sentences, maxChars);
}

function hardSplit(text: string, maxChars: number): string[] {
  const parts: string[] = [];
  for (let index = 0; index < text.length; index += maxChars) {
    parts.push(text.slice(index, index + maxChars).trim());
  }
  return parts.filter(Boolean);
}

function packUnits(units: string[], maxChars: number): string[] {
  const parts: string[] = [];
  let current = "";

  for (const rawUnit of units) {
    const pieces =
      rawUnit.length > maxChars
        ? splitBySentences(rawUnit, maxChars)
        : [rawUnit];

    for (const piece of pieces) {
      if (!piece) continue;
      if (!current) {
        current = piece;
      } else if (current.length + 2 + piece.length <= maxChars) {
        current = `${current}\n\n${piece}`;
      } else {
        parts.push(current);
        current = piece;
      }
    }
  }

  if (current) parts.push(current);
  return parts;
}

/** Splits one text source. Returns `[text]` when it already fits. */
export function splitLectureText(text: string, maxChars: number): string[] {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length <= maxChars) return trimmed ? [trimmed] : [];

  const marked = splitByMarkers(trimmed, maxChars);
  return marked ?? splitByParagraphs(trimmed, maxChars);
}

/**
 * Returns `null` when the input fits in one note. Throws when more parts are
 * needed than the safety cap allows.
 */
export function splitLectureInput({
  summary,
  slidesText,
  maxChars,
  maxParts,
}: SplitLectureInput): LecturePart[] | null {
  const summaryParts = splitLectureText(summary, maxChars);
  const slideParts = splitLectureText(slidesText, maxChars);
  const partCount = Math.max(summaryParts.length, slideParts.length);

  if (partCount <= 1) return null;
  if (partCount > maxParts) {
    throw new Error(
      `This lecture input needs ${partCount} notes, which is more than Lumen can generate at once (${maxParts}). Shorten the summary or split the slides into smaller decks, then generate the parts separately.`
    );
  }

  return Array.from({ length: partCount }, (_, index) => ({
    summary: summaryParts[index] ?? "",
    slidesText: slideParts[index] ?? "",
    partNumber: index + 1,
    partCount,
  }));
}
