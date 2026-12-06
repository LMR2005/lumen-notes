import "server-only";

import { ImageResponse } from "next/og";
import {
  buildPosterArtPrompt,
  fallbackPosterArt,
  inferPosterSubject,
  POSTER_ART_RESPONSE_SCHEMA,
  POSTER_ART_SYSTEM_INSTRUCTION,
  sanitizePosterArt,
  type GeneratedPosterArt,
  type PosterArt,
  type PosterArtCandidates,
} from "@/lib/ai/poster-art";
import { generateJson } from "@/lib/ai/gemini";
import { renderPoster, type PosterRenderData } from "@/lib/poster-render";
import type { AccentName, Block, ShortNote, Span } from "@/lib/data";

export const SHORT_NOTE_IMAGE_BUCKET = "short-note-images";
export const SHORT_NOTE_IMAGE_WIDTH = 1240;
export const SHORT_NOTE_IMAGE_HEIGHT = 1754;

const FALLBACK_ACCENT: AccentName = "forest";
const ACCENTS: AccentName[] = ["forest", "ocean", "clay", "plum"];

export type ShortNoteImageRow = {
  overview: unknown;
  key_points: unknown;
  at_a_glance: unknown;
  terms: unknown;
};

export function asAccent(value: unknown): AccentName {
  return ACCENTS.includes(value as AccentName)
    ? (value as AccentName)
    : FALLBACK_ACCENT;
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function clean(value: unknown, maxLength = 400): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

export function spansText(spans: unknown): string {
  if (!Array.isArray(spans)) return "";
  return spans
    .map((span) => {
      const record = asRecord(span);
      return record ? clean(record.text, 600) : "";
    })
    .join("");
}

export function listText(value: unknown, maxItems = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => spansText(item) || clean(item, 300))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function toShortNote(row: ShortNoteImageRow): ShortNote {
  const glance = (Array.isArray(row.at_a_glance) ? row.at_a_glance : [])
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const label = clean(record.label, 80);
      const value = clean(record.value, 120);
      return label && value ? { label, value } : null;
    })
    .filter((item): item is { label: string; value: string } => item !== null)
    .slice(0, 4);

  const terms = (Array.isArray(row.terms) ? row.terms : [])
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const term = clean(record.term, 120);
      const definition = clean(record.definition, 220);
      return term && definition ? { term, definition } : null;
    })
    .filter((item): item is { term: string; definition: string } => item !== null)
    .slice(0, 4);

  return {
    overview: (Array.isArray(row.overview) ? row.overview : []) as Span[],
    keyPoints: (Array.isArray(row.key_points)
      ? row.key_points
      : []) as Span[][],
    atAGlance: glance,
    terms,
    citations: [],
  };
}

export function formatLectureDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Lecture note";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatShortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function findVisual(blocks: Block[]): PosterRenderData["visual"] {
  for (const block of blocks) {
    if (block.kind === "chart" || block.kind === "diagram") return block;
  }
  return null;
}

export function blockPlainText(block: Block): string {
  if (block.kind === "p") return spansText(block.spans);
  if (block.kind === "list") return block.items.map(spansText).join(" ");
  if (block.kind === "quote") return `${block.text} ${block.attribution}`;
  if (block.kind === "example") {
    return [
      block.question,
      block.answer ?? "",
      block.solution ?? "",
      ...(block.steps ?? []).flatMap((step) => [step.text, step.equation ?? ""]),
    ].join(" ");
  }
  if (block.kind === "practice") return block.question;
  if (block.kind === "chart") {
    return [
      block.title,
      block.caption ?? "",
      block.unit ?? "",
      ...block.labels,
      ...block.values.map(String),
    ].join(" ");
  }
  return [
    block.title,
    block.caption ?? "",
    ...block.steps.flatMap((step) => [step.label, step.detail ?? ""]),
  ].join(" ");
}

export function uniqueStrings(values: string[], maxItems: number, maxLength: number) {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const value of values) {
    const cleanValue = clean(value, maxLength);
    const key = cleanValue.replace(/\s+/g, "").toLowerCase();
    if (!cleanValue || seen.has(key)) continue;
    seen.add(key);
    result.push(cleanValue);
    if (result.length >= maxItems) break;
  }

  return result;
}

export function buildPosterCandidates(
  text: string,
  short: ShortNote
): PosterArtCandidates {
  const numbers = uniqueStrings(
    text.match(
      /\b\d+(?:[.,]\d+)?(?:\s?(?:m\/s|m|s|kg|N|J|W|V|A|%|°|Hz|Pa|K))?\b/g
    ) ?? [],
    12,
    14
  );
  const numberSet = new Set(numbers.map((value) => value.replace(/\s+/g, "")));

  const formulas = uniqueStrings(
    [
      ...short.atAGlance.map((item) => item.value),
      ...(text.match(/[^.;\n]{0,34}[=≈≠≤≥^√∑∫π×÷][^.;\n]{0,34}/g) ?? []),
    ],
    12,
    28
  ).filter((value) => {
    const key = value.replace(/\s+/g, "");
    return !numberSet.has(key);
  });

  const terms = uniqueStrings(
    [
      ...short.terms.map((item) => item.term),
      ...short.atAGlance.map((item) => item.label),
    ],
    10,
    22
  );

  return { numbers, formulas, terms };
}

async function generateArt(
  renderData: PosterRenderData,
  candidates: PosterArtCandidates
): Promise<{ art: PosterArt; artSource: "ai" | "fallback" }> {
  const subject = inferPosterSubject(
    `${renderData.module.code} ${renderData.module.title}`,
    `${renderData.title} ${renderData.subtitle}`
  );

  try {
    const generated = await generateJson<GeneratedPosterArt>({
      system: POSTER_ART_SYSTEM_INSTRUCTION,
      parts: buildPosterArtPrompt({
        module: renderData.module,
        title: renderData.title,
        subtitle: renderData.subtitle,
        overview: renderData.overview,
        headings: renderData.sections.map((section) => section.title),
        candidates,
      }),
      schema: POSTER_ART_RESPONSE_SCHEMA,
      maxOutputTokens: 512,
      timeoutMs: 15_000,
    });

    return {
      art: sanitizePosterArt(
        generated,
        renderData.module.accent,
        candidates,
        subject
      ),
      artSource: "ai",
    };
  } catch (artError) {
    console.warn("[lumen] poster art fallback:", artError);
    return {
      art: fallbackPosterArt(renderData.module.accent, {
        moduleTitle: `${renderData.module.code} ${renderData.module.title}`,
        title: `${renderData.title} ${renderData.subtitle}`,
        candidates,
      }),
      artSource: "fallback",
    };
  }
}

export async function renderShortNoteImage(renderData: PosterRenderData) {
  if (!renderData.overview || renderData.keyPoints.length === 0) {
    throw new Error("The short note has no content to place on an image.");
  }

  const candidates = buildPosterCandidates(
    [
      renderData.overview,
      ...renderData.keyPoints,
      ...renderData.sections.map((section) => section.title),
    ].join(" "),
    {
      overview: [],
      keyPoints: renderData.keyPoints.map((text) => [{ text }]),
      atAGlance: renderData.atAGlance,
      terms: renderData.terms,
      citations: [],
    }
  );

  const { art, artSource } = await generateArt(renderData, candidates);
  const response = new ImageResponse(
    renderPoster(renderData, art) as never,
    {
      width: SHORT_NOTE_IMAGE_WIDTH,
      height: SHORT_NOTE_IMAGE_HEIGHT,
    }
  );
  const bytes = new Uint8Array(await response.arrayBuffer());

  return { bytes, artSource };
}
