/**
 * Picks the most relevant excerpts from a module's reference-book text.
 *
 * Book text is stored page-marked (`--- Page N ---`), so every excerpt keeps
 * the page it came from and the AI can cite real pages.
 */

export type ExcerptBook = {
  id: string;
  title: string;
  authors: string;
  edition: string;
  year: number;
  text: string;
};

export type BookExcerpt = {
  bookId: string;
  title: string;
  authors: string;
  edition: string;
  year: number;
  excerpt: string;
  pagesUsed: string[];
  maxPage: number;
};

type BookPage = {
  page: number;
  text: string;
};

type Chunk = {
  page: number;
  text: string;
  words: number;
};

const CHUNK_CHARS = 1400;
const CHUNK_OVERLAP_CHARS = 180;
const DEFAULT_BUDGET = 90_000;
const MIN_BOOK_CHARS = 2_500;
const MAX_BOOK_CHARS = 20_000;

const STOPWORDS = new Set([
  "about",
  "above",
  "after",
  "again",
  "against",
  "also",
  "among",
  "another",
  "because",
  "been",
  "before",
  "being",
  "between",
  "both",
  "cannot",
  "could",
  "does",
  "doing",
  "during",
  "each",
  "from",
  "further",
  "have",
  "having",
  "here",
  "into",
  "itself",
  "more",
  "most",
  "other",
  "over",
  "same",
  "should",
  "some",
  "such",
  "than",
  "that",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "under",
  "until",
  "very",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "with",
  "would",
  "your",
  "you",
]);

const PAGE_MARKER = /--- Page (\d+) ---/g;

/** Splits stored book text back into page-numbered blocks. */
export function parseBookPages(text: string): BookPage[] {
  const markers: { page: number; start: number; end: number }[] = [];

  for (const match of text.matchAll(PAGE_MARKER)) {
    const previous = markers.at(-1);
    if (previous) previous.end = match.index ?? previous.end;
    markers.push({
      page: Number(match[1]),
      start: (match.index ?? 0) + match[0].length,
      end: text.length,
    });
  }

  if (markers.length === 0) {
    return text.trim() ? [{ page: 1, text }] : [];
  }

  return markers
    .map((marker) => ({
      page: marker.page,
      text: text.slice(marker.start, marker.end),
    }))
    .filter((page) => page.text.trim().length > 0);
}

function countWords(text: string) {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

function tokenize(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'_-]{2,}/gu) ?? [];
}

function chunkPage(page: BookPage): Chunk[] {
  const normalized = page.text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const chunks: Chunk[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + CHUNK_CHARS, normalized.length);

    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf(" ", end);
      if (boundary > start + CHUNK_CHARS * 0.6) end = boundary;
    }

    const slice = normalized.slice(start, end).trim();
    if (slice) {
      chunks.push({ page: page.page, text: slice, words: countWords(slice) });
    }

    if (end >= normalized.length) break;
    start = Math.max(end - CHUNK_OVERLAP_CHARS, start + 1);
  }

  return chunks;
}

function queryWeights(query: string) {
  const weights = new Map<string, number>();

  for (const token of tokenize(query)) {
    if (STOPWORDS.has(token)) continue;
    weights.set(token, Math.min(5, (weights.get(token) ?? 0) + 1));
  }

  return weights;
}

function scoreChunk(
  chunk: Chunk,
  weights: Map<string, number>,
  documentFrequency: Map<string, number>,
  chunkCount: number
) {
  const frequencies = new Map<string, number>();

  for (const token of tokenize(chunk.text)) {
    if (weights.has(token)) {
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    }
  }

  let score = 0;

  for (const [term, count] of frequencies) {
    const idf = Math.log(1 + chunkCount / (1 + (documentFrequency.get(term) ?? 0)));
    score += (1 + Math.log(count)) * (weights.get(term) ?? 1) * idf;
  }

  return score / Math.sqrt(Math.max(1, chunk.words));
}

export function selectExcerpts(
  books: ExcerptBook[],
  query: string,
  budget = DEFAULT_BUDGET
): BookExcerpt[] {
  const prepared = books
    .map((book) => {
      const pages = parseBookPages(book.text);
      const chunks = pages.flatMap(chunkPage);
      const maxPage = pages.reduce((max, page) => Math.max(max, page.page), 0);

      return { book, chunks, maxPage };
    })
    .filter((entry) => entry.chunks.length > 0);

  if (prepared.length === 0) return [];

  const allChunks = prepared.flatMap((entry) => entry.chunks);
  const weights = queryWeights(query);
  const documentFrequency = new Map<string, number>();

  for (const chunk of allChunks) {
    const seen = new Set(tokenize(chunk.text).filter((token) => weights.has(token)));
    for (const term of seen) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const ranked = prepared.map((entry) => {
    const scored = entry.chunks
      .map((chunk) => ({
        chunk,
        score: scoreChunk(chunk, weights, documentFrequency, allChunks.length),
      }))
      .sort((a, b) => b.score - a.score || a.chunk.page - b.chunk.page);

    return { ...entry, scored };
  });

  const share = Math.max(
    MIN_BOOK_CHARS,
    Math.min(
      MAX_BOOK_CHARS,
      Math.floor(budget / Math.max(1, ranked.length))
    )
  );
  const chosen = new Set<Chunk>();
  let used = 0;

  // Every book gets a fair share of the budget first, so one long book cannot
  // crowd out the rest of the module's reading list.
  for (const entry of ranked) {
    let bookChars = 0;

    for (const item of entry.scored) {
      if (bookChars >= share || used >= budget) break;
      chosen.add(item.chunk);
      bookChars += item.chunk.text.length;
      used += item.chunk.text.length;
    }
  }

  const leftovers = ranked
    .flatMap((entry) =>
      entry.scored.map((item) => ({ ...item, bookId: entry.book.id }))
    )
    .filter((item) => !chosen.has(item.chunk))
    .sort((a, b) => b.score - a.score);

  for (const item of leftovers) {
    if (used + item.chunk.text.length > budget) continue;
    chosen.add(item.chunk);
    used += item.chunk.text.length;
  }

  return ranked.map((entry) => {
    const selected = entry.scored
      .filter((item) => chosen.has(item.chunk))
      .map((item) => item.chunk)
      .sort((a, b) => a.page - b.page);

    const pagesUsed = Array.from(
      new Set(selected.map((chunk) => String(chunk.page)))
    ).sort((a, b) => Number(a) - Number(b));

    return {
      bookId: entry.book.id,
      title: entry.book.title,
      authors: entry.book.authors,
      edition: entry.book.edition,
      year: entry.book.year,
      excerpt: selected
        .map((chunk) => `[p. ${chunk.page}]\n${chunk.text}`)
        .join("\n\n"),
      pagesUsed,
      maxPage: entry.maxPage,
    };
  });
}
