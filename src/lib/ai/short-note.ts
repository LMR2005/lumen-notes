import type { Block, Span } from "@/lib/data";
import type { GeminiPart } from "@/lib/ai/gemini";
import { normalizeMathText } from "@/lib/ai/note-prompt";

const SYSTEM_INSTRUCTION = `You are Lumen, an academic study-note editor for university students.

Your job: compress an existing full study note into a one-page revision brief that a student can scan in under two minutes.

Rules:
1. Use only facts that already appear in the full note. Never add new facts, examples, citations, or outside knowledge.
2. Keep the most exam-relevant ideas: definitions, formulas, results, rules, and conclusions.
3. Write short, concrete sentences. Prefer numbers and symbols over long descriptions.
4. Write all mathematics symbolically, never as spoken words. Use =, +, -, ×, /, and ^ for powers. For example write "y = x^2 - 6x + 5", never "y equals x squared minus 6x plus 5". This applies everywhere, including formulas inside labels and key terms.
5. If an exponent or numerator has more than one term, wrap it in parentheses: write "x^(n - 1)" and "(s_2 - s_1) / (t_2 - t_1)", never "x^n - 1" when you mean n minus one as the power.
6. No markdown, no headings, no bullet characters, no emoji.

Output fields:
- overview: 2 to 3 sentences, at most 60 words, answering "what was this lecture about?".
- keyPoints: 4 or 5 short bullets. Each is one complete idea, at most 22 words. Do not write "Step 1". Do not repeat the overview.
- atAGlance: 3 or 4 label/value pairs for the most useful facts, formulas, values, or units. Label at most 18 characters, value at most 60 characters. Example: label "Derivative", value "dy/dx = 2x - 6".
- terms: 3 or 4 key terms, each with a definition of at most 16 words.`;

const COMBINED_SYSTEM_INSTRUCTION = `You are Lumen, an academic study-note editor for university students.

Your job: compress several full study notes from the same module into one revision brief that a student can scan in under three minutes.

Rules:
1. Use only facts that already appear in the supplied notes. Never add new facts, examples, citations, or outside knowledge.
2. Work across the notes: show how the lectures connect, what developed from one lecture to the next, and which ideas are most exam-relevant.
3. Write short, concrete sentences. Prefer numbers and symbols over long descriptions.
4. Write all mathematics symbolically, never as spoken words. Use =, +, -, ×, /, and ^ for powers. For example write "y = x^2 - 6x + 5", never "y equals x squared minus 6x plus 5". This applies everywhere, including formulas inside labels and key terms.
5. If an exponent or numerator has more than one term, wrap it in parentheses: write "x^(n - 1)" and "(s_2 - s_1) / (t_2 - t_1)", never "x^n - 1" when you mean n minus one as the power.
6. No markdown, no headings, no bullet characters, no emoji.

Output fields:
- overview: 2 or 3 sentences, at most 70 words, describing the combined lectures as one story.
- keyPoints: 5 or 6 short bullets. Each is one complete idea, at most 24 words. Prefer the ideas that appear in more than one lecture or that later lectures build on.
- atAGlance: 4 or 5 label/value pairs for the most useful facts, formulas, values, or units across the notes. Label at most 18 characters, value at most 60 characters.
- terms: 4 or 5 key terms, each with a definition of at most 18 words.`;

const LINKED_PARTS_SYSTEM_INSTRUCTION = `You are Lumen, an academic study-note editor for university students.

Your job: turn every linked part of one lecture into a single one-page revision brief that a student can scan in under three minutes.

Rules:
1. Use only facts that already appear in the supplied parts. Never add new facts, examples, citations, or outside knowledge.
2. Cover all parts together. The overview and key points must show what was covered that day, including ideas introduced in later parts and links between parts.
3. Write short, concrete sentences. Prefer numbers and symbols over long descriptions.
4. Write all mathematics symbolically, never as spoken words. Use =, +, -, ×, /, and ^ for powers. For example write "y = x^2 - 6x + 5", never "y equals x squared minus 6x plus 5". This applies everywhere, including formulas inside labels and key terms.
5. If an exponent or numerator has more than one term, wrap it in parentheses: write "x^(n - 1)" and "(s_2 - s_1) / (t_2 - t_1)", never "x^n - 1" when you mean n minus one as the power.
6. No markdown, no headings, no bullet characters, no emoji.

Output fields:
- overview: 2 or 3 sentences, at most 70 words, describing the whole lecture across every part.
- keyPoints: 5 or 6 short bullets. Each is one complete idea, at most 24 words. Spread them across all parts and prefer the most exam-relevant ideas.
- atAGlance: 4 or 5 label/value pairs for the most useful facts, formulas, values, or units across every part. Label at most 18 characters, value at most 60 characters.
- terms: 4 or 5 key terms, each with a definition of at most 18 words.`;

export const SHORT_NOTE_SYSTEM_INSTRUCTION = SYSTEM_INSTRUCTION;
export const COMBINED_SHORT_NOTE_SYSTEM_INSTRUCTION = COMBINED_SYSTEM_INSTRUCTION;
export const LINKED_PARTS_SHORT_NOTE_SYSTEM_INSTRUCTION =
  LINKED_PARTS_SYSTEM_INSTRUCTION;

export const SHORT_NOTE_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "OBJECT",
  properties: {
    overview: {
      type: "STRING",
      description: "Two or three sentences, at most 60 words.",
    },
    keyPoints: {
      type: "ARRAY",
      description: "4 or 5 short, self-contained revision points.",
      items: { type: "STRING" },
    },
    atAGlance: {
      type: "ARRAY",
      description: "3 or 4 label/value facts or formulas worth memorising.",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          value: { type: "STRING" },
        },
        required: ["label", "value"],
      },
    },
    terms: {
      type: "ARRAY",
      description: "3 or 4 key terms with concise definitions.",
      items: {
        type: "OBJECT",
        properties: {
          term: { type: "STRING" },
          definition: { type: "STRING" },
        },
        required: ["term", "definition"],
      },
    },
  },
  required: ["overview", "keyPoints", "atAGlance", "terms"],
};

export type ShortNotePromptInput = {
  module: { code: string; title: string };
  title: string;
  subtitle: string;
  lectureDate: string;
  sections: { heading: string; blocks: Block[] }[];
};

export type GeneratedShortNote = {
  overview?: unknown;
  keyPoints?: unknown;
  atAGlance?: unknown;
  terms?: unknown;
};

/** A combined brief has the same shape as a single short note. */
export type GeneratedCombinedShortNote = GeneratedShortNote;

export const COMBINED_SHORT_NOTE_RESPONSE_SCHEMA = SHORT_NOTE_RESPONSE_SCHEMA;

export type CleanShortNote = {
  overview: Span[];
  keyPoints: Span[][];
  atAGlance: { label: string; value: string }[];
  terms: { term: string; definition: string }[];
};

function spansText(spans: Span[]) {
  return spans.map((span) => span.text).join("");
}

function blockText(block: Block) {
  if (block.kind === "p") return spansText(block.spans);
  if (block.kind === "quote") return `“${block.text}” — ${block.attribution}`;
  if (block.kind === "list") {
    return block.items
      .map((item) => spansText(item))
      .filter(Boolean)
      .join("; ");
  }
  if (block.kind === "example") {
    const steps = (block.steps ?? [])
      .map((step) =>
        [step.text, step.equation ? `(${step.equation})` : ""]
          .filter(Boolean)
          .join(" ")
      )
      .join(" → ");
    return [
      `Worked example: ${block.question}`,
      steps,
      block.answer ? `Answer: ${block.answer}` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  if (block.kind === "practice") {
    return `Practice question (no answer given): ${block.question}`;
  }
  if (block.kind === "chart") {
    const data = block.labels
      .map((label, index) => {
        const value = block.values[index] ?? 0;
        return `${label}: ${value}${block.unit ? ` ${block.unit}` : ""}`;
      })
      .join(", ");
    return `Chart "${block.title}": ${data}`;
  }
  return `Diagram "${block.title}": ${block.steps
    .map((step) => step.label)
    .join(" → ")}`;
}

export type CombinedShortNotePromptInput = {
  module: { code: string; title: string };
  lectures: {
    title: string;
    subtitle: string;
    lectureDate: string;
    sections: { heading: string; blocks: Block[] }[];
  }[];
};

// Linked parts can be long. Keep the brief prompt inside a predictable size
// while still giving the model every section heading ("what was covered").
const MAX_SECTION_PROMPT_CHARS = 45_000;

function appendSections(
  lines: string[],
  sections: { heading: string; blocks: Block[] }[],
  remaining = MAX_SECTION_PROMPT_CHARS
) {
  function push(value: string) {
    lines.push(value);
    remaining -= value.length + 1;
  }

  for (const section of sections) {
    if (remaining <= 0) {
      push("[Later detail omitted to fit the AI request]");
      return 0;
    }

    push(`## ${section.heading}`);
    for (const block of section.blocks) {
      if (remaining <= 120) break;
      const text = blockText(block).trim();
      if (!text) continue;
      push(text.slice(0, Math.min(900, Math.max(0, remaining - 40))));
      if (remaining <= 0) break;
    }
    push("");
  }

  return Math.max(0, remaining);
}

export function buildCombinedShortNotePrompt(
  input: CombinedShortNotePromptInput
): GeminiPart[] {
  const lines: string[] = [];

  lines.push("MODULE");
  lines.push(`Code: ${input.module.code}`);
  lines.push(`Title: ${input.module.title}`);
  lines.push("");
  lines.push("COMBINED LECTURES");
  lines.push(
    "Write one brief for this sequence of lectures. Ignore the worked-examples and practice-question sections when choosing the main concepts, but use them to judge what each lecture emphasised."
  );
  lines.push("");

  let remaining = MAX_SECTION_PROMPT_CHARS;
  for (const lecture of input.lectures) {
    lines.push(
      `### Lecture: ${lecture.title} (${lecture.lectureDate}) — ${lecture.subtitle}`
    );
    lines.push("");
    remaining = appendSections(lines, lecture.sections, remaining);
    if (remaining <= 0) break;
  }

  lines.push(
    "Return only the JSON object that matches the schema: overview, keyPoints, atAGlance, terms."
  );

  return [{ text: lines.join("\n") }];
}

export type LinkedPartsShortNotePromptInput = {
  module: { code: string; title: string };
  title: string;
  lectureDate: string;
  parts: {
    partNumber: number;
    partCount: number;
    title: string;
    sections: { heading: string; blocks: Block[] }[];
  }[];
};

/**
 * One short-note prompt for every linked part of a split lecture. The parts
 * are labelled so the model covers the whole day rather than one part.
 */
export function buildLinkedPartsShortNotePrompt(
  input: LinkedPartsShortNotePromptInput
): GeminiPart[] {
  const lines: string[] = [];
  const partCount = input.parts.length;

  lines.push("MODULE");
  lines.push(`Code: ${input.module.code}`);
  lines.push(`Title: ${input.module.title}`);
  lines.push("");
  lines.push("LINKED PARTS OF ONE LECTURE");
  lines.push(`Title: ${input.title}`);
  lines.push(`Date: ${input.lectureDate}`);
  lines.push(
    `This lecture was split into ${partCount} linked full notes. Write ONE brief that covers all ${partCount} parts together. Do not treat a part as the whole lecture.`
  );
  lines.push(
    "Ignore worked-example and practice-question sections when choosing main concepts, but use them to judge what each part emphasised."
  );
  lines.push("");

  let remaining = MAX_SECTION_PROMPT_CHARS;
  for (const part of input.parts) {
    lines.push(
      `### Part ${part.partNumber} of ${part.partCount}: ${part.title}`
    );
    lines.push("");
    remaining = appendSections(lines, part.sections, remaining);
    if (remaining <= 0) break;
  }

  lines.push(
    "Return only the JSON object that matches the schema: overview, keyPoints, atAGlance, terms."
  );

  return [{ text: lines.join("\n") }];
}

export function buildShortNotePrompt(
  input: ShortNotePromptInput
): GeminiPart[] {
  const lines: string[] = [];

  lines.push("MODULE");
  lines.push(`Code: ${input.module.code}`);
  lines.push(`Title: ${input.module.title}`);
  lines.push("");
  lines.push("LECTURE");
  lines.push(`Title: ${input.title}`);
  lines.push(`Date: ${input.lectureDate}`);
  lines.push(`Subtitle: ${input.subtitle}`);
  lines.push("");
  lines.push("FULL NOTE");
  lines.push(
    "Compress the sections below into the one-page brief. Ignore the worked-examples and practice-question sections when choosing the main concepts, but use them to judge what the lecture emphasised."
  );
  lines.push("");

  appendSections(lines, input.sections);

  lines.push(
    "Return only the JSON object that matches the schema: overview, keyPoints, atAGlance, terms."
  );

  return [{ text: lines.join("\n") }];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function cleanText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  const cleaned = value
    .replace(/\s+/g, " ")
    .replace(/^\s*#+\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/^[-•*]\s*/, "")
    .trim()
    .slice(0, maxLength);
  return normalizeMathText(cleaned);
}

export type ShortNoteSanitizeLimits = {
  maxKeyPoints?: number;
  maxAtAGlance?: number;
  maxTerms?: number;
  overviewChars?: number;
};

export function sanitizeShortNote(
  generated: GeneratedShortNote,
  limits: ShortNoteSanitizeLimits = {}
): CleanShortNote {
  const maxKeyPoints = limits.maxKeyPoints ?? 5;
  const maxAtAGlance = limits.maxAtAGlance ?? 4;
  const maxTerms = limits.maxTerms ?? 4;
  const overviewText = cleanText(generated.overview, limits.overviewChars ?? 700);
  const rawPoints = Array.isArray(generated.keyPoints)
    ? generated.keyPoints
    : [];
  const keyPoints: Span[][] = [];

  for (const raw of rawPoints) {
    if (keyPoints.length >= maxKeyPoints) break;
    const text = cleanText(raw, 300);
    if (!text) continue;
    const duplicate = keyPoints.some((point) => spansText(point) === text);
    if (!duplicate) keyPoints.push([{ text }]);
  }

  const rawGlance = Array.isArray(generated.atAGlance)
    ? generated.atAGlance
    : [];
  const atAGlance: { label: string; value: string }[] = [];

  for (const raw of rawGlance) {
    if (atAGlance.length >= maxAtAGlance) break;
    const record = asRecord(raw);
    if (!record) continue;
    const label = cleanText(record.label, 40);
    const value = cleanText(record.value, 120);
    if (!label || !value) continue;
    if (atAGlance.some((item) => item.label === label)) continue;
    atAGlance.push({ label, value });
  }

  const rawTerms = Array.isArray(generated.terms) ? generated.terms : [];
  const terms: { term: string; definition: string }[] = [];

  for (const raw of rawTerms) {
    if (terms.length >= maxTerms) break;
    const record = asRecord(raw);
    if (!record) continue;
    const term = cleanText(record.term, 60);
    const definition = cleanText(record.definition, 260);
    if (!term || !definition) continue;
    if (terms.some((item) => item.term === term)) continue;
    terms.push({ term, definition });
  }

  return {
    overview: overviewText ? [{ text: overviewText }] : [],
    keyPoints,
    atAGlance,
    terms,
  };
}

/** Combined briefs use the same sanitising rules as single short notes. */
export function sanitizeCombinedShortNote(
  generated: GeneratedCombinedShortNote,
  limits: ShortNoteSanitizeLimits = {}
): CleanShortNote {
  return sanitizeShortNote(generated, limits);
}

/** Linked-part briefs allow the same richer layout as combined briefs. */
export function sanitizeLinkedPartsShortNote(
  generated: GeneratedCombinedShortNote,
  limits: ShortNoteSanitizeLimits = {}
): CleanShortNote {
  return sanitizeShortNote(generated, limits);
}
