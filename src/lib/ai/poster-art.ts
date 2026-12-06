import type { AccentName } from "@/lib/data";
import type { GeminiPart } from "@/lib/ai/gemini";

export const POSTER_SUBJECTS = [
  "mathematics",
  "physics",
  "computing",
  "engineering",
  "science",
  "humanities",
  "business",
  "general",
] as const;

export const POSTER_MOTIFS = [
  "numbers",
  "grid",
  "waves",
  "circuits",
  "molecules",
  "orbits",
  "geometry",
  "letters",
  "contours",
] as const;

export type PosterSubject = (typeof POSTER_SUBJECTS)[number];
export type PosterMotif = (typeof POSTER_MOTIFS)[number];

export type PosterArt = {
  /** Deep colour used for ink, nodes, and chart marks. */
  base: string;
  /** Warm highlight colour used for details and secondary chart segments. */
  accent: string;
  /** Paper colour for the background wash. */
  paper: string;
  subject: PosterSubject;
  motif: PosterMotif;
  /** 1 = quiet, 2 = balanced, 3 = busy. */
  density: 1 | 2 | 3;
  /** Exact numbers, formulas, or terms copied from the note for the backdrop. */
  symbols: string[];
};

export type PosterArtCandidates = {
  numbers: string[];
  formulas: string[];
  terms: string[];
};

type PosterArtInput = {
  module: { code: string; title: string };
  title: string;
  subtitle: string;
  overview: string;
  headings: string[];
  candidates: PosterArtCandidates;
};

type GeneratedPosterArt = {
  baseColor?: unknown;
  accentColor?: unknown;
  paperColor?: unknown;
  subject?: unknown;
  motif?: unknown;
  density?: unknown;
  symbols?: unknown;
};

const POSTER_ART_SYSTEM_INSTRUCTION = `You are the art director for Lumen, a premium academic study-note app.

Design an original one-page A4 lecture poster that will be composed from the note's real text and charts. The AI is not painting the text: it chooses the visual world, palette, and the exact note symbols that appear in the background.

Rules:
1. Return a three-colour palette as six-digit hex values:
   - baseColor: a deep, saturated colour for ink and chart marks.
   - accentColor: a warm highlight that contrasts with baseColor.
   - paperColor: a light paper colour for the page.
2. Identify the subject: mathematics, physics, computing, engineering, science, humanities, business, or general.
3. Pick a background motif from: numbers, grid, waves, circuits, molecules, orbits, geometry, letters, contours.
   - For mathematics, prefer "numbers" or "geometry" so the background feels like equations, axes, and counting.
   - For physics, prefer "orbits" or "waves".
   - For computing, prefer "circuits" or "grid".
4. Pick a density of 1, 2, or 3. Keep it low where text sits.
5. Pick 6 to 9 backgroundSymbols from the supplied candidate lists. Copy them exactly, character for character. Prefer numbers and formulas for mathematics and physics. Never invent a symbol, value, or formula.
6. Do not include people, logos, or literal photographs. The renderer turns your choices into an original vector illustration.`;

const POSTER_ART_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "OBJECT",
  properties: {
    baseColor: {
      type: "STRING",
      description: "Deep primary colour as #rrggbb.",
    },
    accentColor: {
      type: "STRING",
      description: "Warm highlight colour as #rrggbb.",
    },
    paperColor: {
      type: "STRING",
      description: "Light paper colour as #rrggbb.",
    },
    subject: {
      type: "STRING",
      enum: [...POSTER_SUBJECTS],
      description: "Academic subject family.",
    },
    motif: {
      type: "STRING",
      enum: [...POSTER_MOTIFS],
      description: "Background motif.",
    },
    density: {
      type: "INTEGER",
      description: "Background complexity from 1 (quiet) to 3 (busy).",
    },
    symbols: {
      type: "ARRAY",
      description:
        "Six to nine exact symbols copied from the supplied candidates.",
      items: { type: "STRING" },
    },
  },
  required: [
    "baseColor",
    "accentColor",
    "paperColor",
    "subject",
    "motif",
    "density",
    "symbols",
  ],
};

const FALLBACK_PALETTES: Record<
  AccentName,
  Pick<PosterArt, "base" | "accent" | "paper">
> = {
  forest: { base: "#173f35", accent: "#c08a3e", paper: "#f2eee3" },
  ocean: { base: "#1f4258", accent: "#c07f45", paper: "#edf2f3" },
  clay: { base: "#7b3720", accent: "#c0964e", paper: "#f7eee6" },
  plum: { base: "#4c2f4a", accent: "#b78d4f", paper: "#f3ecf1" },
};

const FALLBACK_MOTIFS: Record<AccentName, PosterMotif> = {
  forest: "numbers",
  ocean: "waves",
  clay: "geometry",
  plum: "letters",
};

const SUBJECT_WORDS: [PosterSubject, RegExp][] = [
  ["mathematics", /\b(math|calculus|algebra|geometry|statistic|numeracy)\b/i],
  ["physics", /\b(physic|mechanic|kinematic|optic|electric|thermo)\b/i],
  ["computing", /\b(comput|program|algorithm|software|data|network|code)\b/i],
  ["engineering", /\b(engineer|circuit|mechanic|material|structural)\b/i],
  ["science", /\b(chem|biolog|science|laboratory)\b/i],
  ["humanities", /\b(history|literature|philosoph|language|law)\b/i],
  ["business", /\b(business|economic|account|finance|management)\b/i],
];

const SUBJECT_FALLBACK_MOTIFS: Record<PosterSubject, PosterMotif> = {
  mathematics: "numbers",
  physics: "orbits",
  computing: "circuits",
  engineering: "geometry",
  science: "molecules",
  humanities: "letters",
  business: "grid",
  general: "contours",
};

export function inferPosterSubject(
  moduleTitle: string,
  title: string
): PosterSubject {
  const haystack = `${moduleTitle} ${title}`;
  for (const [subject, pattern] of SUBJECT_WORDS) {
    if (pattern.test(haystack)) return subject;
  }
  return "general";
}

export function buildPosterArtPrompt(input: PosterArtInput): GeminiPart[] {
  const lines = [
    "Design the visual world for this lecture poster.",
    "",
    `Module: ${input.module.code} - ${input.module.title}`,
    `Lecture: ${input.title}`,
    `Subtitle: ${input.subtitle}`,
    `Overview: ${input.overview}`,
    "",
    "Sections covered:",
    ...input.headings.slice(0, 8).map((heading) => `- ${heading}`),
    "",
    "Numbers found in the note:",
    ...(input.candidates.numbers.length > 0
      ? input.candidates.numbers.slice(0, 10).map((value) => `- ${value}`)
      : ["- none"]),
    "",
    "Formulas found in the note:",
    ...(input.candidates.formulas.length > 0
      ? input.candidates.formulas.slice(0, 10).map((value) => `- ${value}`)
      : ["- none"]),
    "",
    "Key terms found in the note:",
    ...(input.candidates.terms.length > 0
      ? input.candidates.terms.slice(0, 10).map((value) => `- ${value}`)
      : ["- none"]),
    "",
    "Return only the JSON object that matches the schema.",
  ];

  return [{ text: lines.join("\n") }];
}

function cleanHex(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const match = value.trim().match(/^#?([0-9a-f]{6})$/i);
  return match ? `#${match[1].toLowerCase()}` : fallback;
}

function cleanSymbol(value: unknown, maxLength = 22) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function normalizeSymbol(value: string) {
  return value.replace(/\s+/g, "").toLowerCase();
}

function fallbackSymbols(candidates: PosterArtCandidates) {
  const all = [
    ...candidates.formulas,
    ...candidates.numbers,
    ...candidates.terms,
  ];
  const symbols: string[] = [];
  for (const candidate of all) {
    const clean = cleanSymbol(candidate);
    if (!clean) continue;
    if (symbols.some((item) => normalizeSymbol(item) === normalizeSymbol(clean))) {
      continue;
    }
    symbols.push(clean);
    if (symbols.length >= 8) break;
  }
  return symbols;
}

export function sanitizePosterArt(
  generated: GeneratedPosterArt,
  accent: AccentName,
  candidates: PosterArtCandidates,
  fallbackSubject: PosterSubject = "general"
): PosterArt {
  const fallback = FALLBACK_PALETTES[accent] ?? FALLBACK_PALETTES.forest;
  const rawSubject =
    typeof generated.subject === "string"
      ? generated.subject.trim().toLowerCase()
      : "";
  const subject = (POSTER_SUBJECTS as readonly string[]).includes(rawSubject)
    ? (rawSubject as PosterSubject)
    : fallbackSubject;
  const rawMotif =
    typeof generated.motif === "string"
      ? generated.motif.trim().toLowerCase()
      : "";
  const motif = (POSTER_MOTIFS as readonly string[]).includes(rawMotif)
    ? (rawMotif as PosterMotif)
    : SUBJECT_FALLBACK_MOTIFS[subject];
  const rawDensity =
    typeof generated.density === "number" ? Math.round(generated.density) : 2;
  const density = (rawDensity >= 1 && rawDensity <= 3 ? rawDensity : 2) as
    | 1
    | 2
    | 3;

  const allowed = new Map<string, string>();
  for (const candidate of [
    ...candidates.numbers,
    ...candidates.formulas,
    ...candidates.terms,
  ]) {
    const clean = cleanSymbol(candidate);
    if (clean) allowed.set(normalizeSymbol(clean), clean);
  }

  const symbols: string[] = [];
  const rawSymbols = Array.isArray(generated.symbols) ? generated.symbols : [];
  for (const raw of rawSymbols) {
    const clean = cleanSymbol(raw);
    const exact = allowed.get(normalizeSymbol(clean));
    if (!exact) continue;
    if (symbols.some((item) => normalizeSymbol(item) === normalizeSymbol(exact))) {
      continue;
    }
    symbols.push(exact);
    if (symbols.length >= 9) break;
  }

  return {
    base: cleanHex(generated.baseColor, fallback.base),
    accent: cleanHex(generated.accentColor, fallback.accent),
    paper: cleanHex(generated.paperColor, fallback.paper),
    subject,
    motif,
    density,
    symbols: symbols.length > 0 ? symbols : fallbackSymbols(candidates),
  };
}

export function fallbackPosterArt(
  accent: AccentName,
  candidateInput: {
    moduleTitle?: string;
    title?: string;
    candidates?: PosterArtCandidates;
  } = {}
): PosterArt {
  const subject = inferPosterSubject(
    candidateInput.moduleTitle ?? "",
    candidateInput.title ?? ""
  );

  return {
    ...(FALLBACK_PALETTES[accent] ?? FALLBACK_PALETTES.forest),
    subject,
    motif: subject === "general" ? FALLBACK_MOTIFS[accent] : SUBJECT_FALLBACK_MOTIFS[subject],
    density: 2,
    symbols: candidateInput.candidates
      ? fallbackSymbols(candidateInput.candidates)
      : [],
  };
}

export { POSTER_ART_RESPONSE_SCHEMA, POSTER_ART_SYSTEM_INSTRUCTION };
export type { GeneratedPosterArt };
