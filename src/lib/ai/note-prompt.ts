import type { Block, Citation, Span } from "@/lib/data";
import type { GeminiPart } from "@/lib/ai/gemini";
import type { BookExcerpt } from "@/lib/ai/grounding";

const SYSTEM_INSTRUCTION = `You are Lumen, an academic study-note writer for university students.

Your job: turn the lecture input (a written summary and/or lecture slides) into a full, structured, exam-ready note that is grounded in the module's reference books.

How to work:
1. Read the lecture summary and slides first. They define what the note must cover.
2. Use the reference-book excerpts to define, explain, contextualise, and extend those points. Prioritise excerpts that match the lecture topics.
3. Write in your own words. Do not copy long passages from the books.
4. Never invent facts. If the books do not cover a point, explain it from the lecture input and do not attach a book citation to it.
5. Only cite bookId values and page numbers that appear in the provided excerpts. Every citation must be a real page from the supplied text. Never guess a page number.
6. If a section has no support in the books, return an empty citations array for that section.

Output requirements:
- title: a specific lecture title, at most 12 words, no quotation marks.
- subtitle: one sentence describing what the note covers.
- Produce 4 to 6 content sections in a logical order (overview, key concepts, mechanisms or detail, applications, exam focus).
- Each section has 2 to 5 blocks.
- Blocks use kind "p" for a paragraph with a "text" field, "list" for a list with an "items" array (set "ordered" true for steps or rankings), or "quote" only for a short exact quotation with an "attribution" field naming the book and page.
- Every full note must include at least one visual block. If the lecture input contains numeric data (a table, values over time, values for different x positions, or counts for categories), that visual must be a chart for the data. If there are no numbers, use a diagram for a process, cycle, classification, or hierarchy. Add up to three visuals only where they genuinely help.
  - kind "chart" for numbers: set "chartType" to "bar" or "line", short "labels", matching numeric "values", an optional "unit", and a "title". Use only numbers that appear in the lecture input, slides, or book excerpts. Never invent values or estimate data. Use a line chart when the labels have a natural order such as time, x-values, or steps; use a bar chart when comparing separate categories.
  - kind "diagram" for a process, cycle, classification, or hierarchy: set a "title" and 2 to 6 "steps", each with a short "label" and optional "detail".
- Give every visual a short "caption" explaining what the student should notice.
- Aim for 900 to 1800 words in the content sections.
- Write all mathematics symbolically, never as spoken words. Use =, +, -, ×, /, and ^ for powers. For example write "y = x^2 - 6x + 5", never "y equals x squared minus 6x plus 5". This applies everywhere, including when the book or slide spells the maths out in words — translate it into symbols. If an exponent or numerator has more than one term, wrap it in parentheses: write "x^(n - 1)" and "(s_2 - s_1) / (t_2 - t_1)", never "x^n - 1" when you mean n minus one as the power.
- Also return workedExamples and practiceQuestions. These are added as their own sections at the end of the note, so do not include them in the content sections.

Worked examples:
- Give 1 to 3 questions based ONLY on the lecture input (the slides and written summary), never on the reference books. Do not cite a book for these.
- Keep them short and easy to scan. Never return the whole solution as one paragraph.
- Return "steps" as 2 to 5 numbered steps. Each step has "text": one short instruction or reason, ideally one sentence and never more than two. Do not write "Step 1" inside the text; the note adds the step number.
- For maths or numerical work, put the actual equation on its own line in "equation" instead of burying it in the text. Keep the algebra short and use symbols only: "f'(x) = 2·3x + 2" then "f'(x) = 6x + 2". Never write "equals", "squared", "cubed", "plus", "minus", "times", or "divided by" in an equation.
- Finish with "answer": the final result on one line for maths, or a one-sentence conclusion for theory. Do not repeat the full working there. When the answer is a formula, write it symbolically too, for example "h'(x) = 2x - 6" or "x = 3".
- For theoretical subjects, leave "equation" out. Each step should make one clear point in plain language, and the final answer must directly answer the question in one or two sentences.

Practice questions:
- Give 2 to 4 questions based on the reference-book excerpts so students can test themselves. Each question must name the bookId and page that supports it. Never include an answer, hint, or solution for a practice question — the student must do it on their own. Write the question so its answer can be found on that page.
- Prefer problems the student can work out with pen and paper: calculations, derivations, short proofs, traces, or applying a rule to a new case. For maths and quantitative subjects, draw on the book's worked examples or exercises and state the exact task (for example "Differentiate ..." or "Find ..."), not just "What is the definition of ...".
- Write maths inside practice questions symbolically as well, for example "Find the stationary points of h(x) = x^2 - 6x + 5", never "h of x equals x squared minus 6x plus 5".

- Use plain prose: no markdown syntax, no '#' headings, no bold markers, no emoji.
- Match the language of the lecture input. Default to English when mixed.`;

export const NOTE_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: "OBJECT",
  properties: {
    title: {
      type: "STRING",
      description: "Specific lecture title, max 12 words.",
    },
    subtitle: {
      type: "STRING",
      description: "One sentence describing what the note covers.",
    },
    sections: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          heading: { type: "STRING" },
          blocks: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                kind: {
                  type: "STRING",
                  enum: ["p", "list", "quote", "chart", "diagram"],
                },
                text: {
                  type: "STRING",
                  description: "Paragraph or quotation text.",
                },
                items: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                  description: "List items when kind is list.",
                },
                ordered: {
                  type: "BOOLEAN",
                  description: "True for a numbered list.",
                },
                attribution: {
                  type: "STRING",
                  description: "Book title and page for a quote.",
                },
                title: {
                  type: "STRING",
                  description: "Chart or diagram title.",
                },
                caption: {
                  type: "STRING",
                  description: "One sentence explaining what to notice.",
                },
                chartType: {
                  type: "STRING",
                  enum: ["bar", "line"],
                  description: "Chart style when kind is chart.",
                },
                labels: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                  description: "Category labels for a chart (2 to 8).",
                },
                values: {
                  type: "ARRAY",
                  items: { type: "NUMBER" },
                  description: "Numeric values matching the chart labels.",
                },
                unit: {
                  type: "STRING",
                  description: "Optional unit shown on the chart, such as % or ms.",
                },
                steps: {
                  type: "ARRAY",
                  description: "Ordered steps when kind is diagram.",
                  items: {
                    type: "OBJECT",
                    properties: {
                      label: { type: "STRING" },
                      detail: { type: "STRING" },
                    },
                    required: ["label"],
                  },
                },
              },
              required: ["kind"],
            },
          },
          citations: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                bookId: { type: "STRING" },
                page: { type: "STRING" },
              },
              required: ["bookId", "page"],
            },
          },
        },
        required: ["heading", "blocks", "citations"],
      },
    },
    workedExamples: {
      type: "ARRAY",
      description:
        "1 to 3 questions from the lecture input, each with short numbered steps and a final answer.",
      items: {
        type: "OBJECT",
        properties: {
          question: {
            type: "STRING",
            description: "The example question from the slides or summary.",
          },
          steps: {
            type: "ARRAY",
            description:
              "2 to 5 steps. Keep each step short; put maths on the equation line.",
            items: {
              type: "OBJECT",
              properties: {
                text: {
                  type: "STRING",
                  description:
                    "One short instruction or explanation, at most two sentences.",
                },
                equation: {
                  type: "STRING",
                  description:
                    "Optional symbolic equation or expression shown large under this step, for example y = x^2 - 6x + 5. Use ^ for powers; never spell out equals, squared, plus, minus, times, or divided by.",
                },
              },
              required: ["text"],
            },
          },
          answer: {
            type: "STRING",
            description:
              "Final result on one line for maths, or a one-sentence conclusion for theory.",
          },
        },
        required: ["question", "steps", "answer"],
      },
    },
    practiceQuestions: {
      type: "ARRAY",
      description:
        "2 to 4 questions from the reference books, with no answers. The student solves these alone.",
      items: {
        type: "OBJECT",
        properties: {
          question: {
            type: "STRING",
            description: "A question answerable from the cited book page.",
          },
          bookId: {
            type: "STRING",
            description: "The book id from the supplied excerpts.",
          },
          page: {
            type: "STRING",
            description: "The page in the supplied excerpts supporting this question.",
          },
        },
        required: ["question", "bookId", "page"],
      },
    },
  },
  required: ["title", "subtitle", "sections", "workedExamples", "practiceQuestions"],
};

export type NotePromptInput = {
  module: { code: string; title: string; semester: number };
  lectureTitle: string;
  lectureDate: string;
  summary: string;
  slidesName?: string;
  slidesText: string;
  slidesAsPdf: boolean;
  excerpts: BookExcerpt[];
  partNumber?: number;
  partCount?: number;
};

export function buildNotePrompt(input: NotePromptInput): GeminiPart[] {
  const lines: string[] = [];

  lines.push("MODULE");
  lines.push(`Code: ${input.module.code}`);
  lines.push(`Title: ${input.module.title}`);
  lines.push(`Semester: ${input.module.semester}`);
  lines.push("");

  if (input.partCount && input.partCount > 1) {
    lines.push("NOTE PART");
    lines.push(
      `This is part ${input.partNumber ?? 1} of ${input.partCount}. Cover only this part of the lecture input. Do not invent content from parts that are not supplied.`
    );
    lines.push("");
  }

  lines.push("LECTURE INPUT");
  lines.push(`Title: ${input.lectureTitle || "(untitled lecture)"}`);
  lines.push(`Date: ${input.lectureDate}`);
  lines.push("");

  if (input.summary) {
    lines.push("Lecture summary:");
    lines.push('"""');
    lines.push(input.summary);
    lines.push('"""');
  } else {
    lines.push(
      "No written summary was provided. Base the note on the lecture slides."
    );
  }
  lines.push("");

  lines.push("LECTURE SLIDES");
  if (input.slidesAsPdf) {
    lines.push(
      `The slide deck ${input.slidesName ? `"${input.slidesName}"` : ""} is attached to this request as a PDF. Read it as the lecture's slide content.`
    );
  } else if (input.slidesText) {
    lines.push("Slide text and speaker notes:");
    lines.push('"""');
    lines.push(input.slidesText);
    lines.push('"""');
  } else {
    lines.push("No lecture slides were provided.");
  }
  lines.push("");

  lines.push("REFERENCE BOOK EXCERPTS");
  lines.push(
    "Each excerpt is page-marked with [p. N], meaning page N of that book. Cite only these bookId values and pages."
  );
  lines.push("");

  for (const excerpt of input.excerpts) {
    lines.push(`BOOK id=${excerpt.bookId}`);
    lines.push(`Title: ${excerpt.title}`);
    if (excerpt.authors) lines.push(`Authors: ${excerpt.authors}`);
    if (excerpt.edition) lines.push(`Edition: ${excerpt.edition}`);
    if (excerpt.year) lines.push(`Year: ${excerpt.year}`);
    lines.push('"""');
    lines.push(excerpt.excerpt);
    lines.push('"""');
    lines.push("");
  }

  lines.push(
    input.partCount && input.partCount > 1
      ? `Now write part ${input.partNumber ?? 1} of ${input.partCount} as JSON that matches the required schema. Cite the provided books where they support this part.`
      : "Now write the full detailed note as JSON that matches the required schema. Cite the provided books where they support the lecture."
  );

  return [{ text: lines.join("\n") }];
}

export const NOTE_SYSTEM_INSTRUCTION = SYSTEM_INSTRUCTION;

/* -------------------------------------------------------------------------- */
/* Response sanitising                                                        */
/* -------------------------------------------------------------------------- */

export type GeneratedNote = {
  title?: unknown;
  subtitle?: unknown;
  sections?: unknown;
  workedExamples?: unknown;
  practiceQuestions?: unknown;
};

export type CleanSection = {
  heading: string;
  blocks: Block[];
  citations: Citation[];
};

export type CleanNote = {
  title: string;
  subtitle: string;
  readMinutes: number;
  sections: CleanSection[];
  sources: { bookId: string; pages: string[] }[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function cleanText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\s+/g, " ")
    .replace(/^\s*#+\s*/, "")
    .replace(/\*\*/g, "")
    .trim()
    .slice(0, maxLength);
}

const SPOKEN_MATH =
  /\b(equals|squared|cubed|plus|minus|times|divided by|to the power|prime)\b/i;

const SPOKEN_DIGITS: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
};

/** Fixes formulas such as "x^n - one" without touching ordinary prose. */
function normalizeSpokenDigits(value: string) {
  return value.replace(
    /([=+\-×/^]\s*)(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi,
    (_match, operator: string, word: string) =>
      `${operator}${SPOKEN_DIGITS[word.toLowerCase()] ?? word}`
  );
}

/**
 * Textbooks and slides often spell maths out in words. Convert that spoken
 * form into symbols so the reader can show "y = x^2 - 6x + 5" instead of
 * "y equals x squared minus 6x plus 5".
 */
function symbolizeMath(value: string) {
  if (!SPOKEN_MATH.test(value)) return value;

  return value
    .replace(/\b([a-zA-Z]) of x\b/g, "$1(x)")
    .replace(/\b([a-zA-Z]) prime\b/g, "$1'")
    .replace(/\bdelta\s+([a-zA-Z])\b/g, "Δ$1")
    .replace(/\bthe square root of\s+([a-zA-Z0-9]+)/gi, "√$1")
    .replace(
      /\bthe quantity\s+(.+?)\s+to the power\s+(\d+)/gi,
      "($1)^$2"
    )
    .replace(/\ball divided by\s+/gi, "/ ")
    .replace(/\bequals\b/gi, "=")
    .replace(/\bsquared\b/gi, "^2")
    .replace(/\bcubed\b/gi, "^3")
    .replace(/\bto the power of\s+/gi, "^")
    .replace(/\bto the power\s+/gi, "^")
    .replace(/\bplus\b/gi, "+")
    .replace(/\bminus\b/gi, "-")
    .replace(/\btimes\b/gi, "×")
    .replace(/\bdivided by\b/gi, "/")
    .replace(/\s*([=+\-×/])\s*/g, " $1 ")
    .replace(/\s*\^\s*/g, "^")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Only rewrite prose when it clearly contains an equation, so ordinary text
 * such as "mean squared error" is left alone.
 */
export function normalizeMathText(value: string) {
  if (!value) return value;
  const digitsFixed = normalizeSpokenDigits(value);
  if (!/\b(equals|squared|cubed|to the power)\b/i.test(digitsFixed)) {
    return digitsFixed;
  }
  if (
    !/[=+\-×/]|\b(equals|squared|cubed|plus|minus|times)\b/i.test(digitsFixed)
  ) {
    return digitsFixed;
  }
  return normalizeSpokenDigits(symbolizeMath(digitsFixed));
}

function listItemText(value: unknown) {
  if (typeof value === "string") return cleanText(value, 1500);
  const record = asRecord(value);
  return record ? cleanText(record.text, 1500) : "";
}

function cleanNumber(value: unknown) {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(/,/g, "").trim())
        : Number.NaN;

  if (!Number.isFinite(number)) return null;
  return Math.max(-1_000_000_000, Math.min(1_000_000_000, number));
}

function sanitizeChart(record: Record<string, unknown>): Block | null {
  const rawLabels = Array.isArray(record.labels) ? record.labels : [];
  const rawValues = Array.isArray(record.values) ? record.values : [];
  const count = Math.min(rawLabels.length, rawValues.length, 8);

  const labels: string[] = [];
  const values: number[] = [];

  for (let index = 0; index < count; index += 1) {
    const label = cleanText(rawLabels[index], 40);
    const value = cleanNumber(rawValues[index]);
    if (!label || value === null) continue;
    labels.push(label);
    values.push(Math.round(value * 1000) / 1000);
  }

  if (labels.length < 2) return null;

  const title = cleanText(record.title, 120);
  if (!title) return null;

  return {
    kind: "chart",
    chartType: record.chartType === "line" ? "line" : "bar",
    title,
    caption: cleanText(record.caption, 240) || undefined,
    labels,
    values,
    unit: cleanText(record.unit, 20) || undefined,
  };
}

function sanitizeDiagram(record: Record<string, unknown>): Block | null {
  const rawSteps = Array.isArray(record.steps) ? record.steps : [];
  const steps: { label: string; detail?: string }[] = [];

  for (const raw of rawSteps) {
    if (steps.length >= 6) break;

    const stepRecord = asRecord(raw);
    const label = cleanText(
      typeof raw === "string" ? raw : stepRecord?.label,
      80
    );
    if (!label) continue;

    const detail = cleanText(stepRecord?.detail, 180);
    steps.push(detail ? { label, detail } : { label });
  }

  if (steps.length < 2) return null;

  return {
    kind: "diagram",
    title: cleanText(record.title, 120) || "Process overview",
    caption: cleanText(record.caption, 240) || undefined,
    steps,
  };
}

type VisualBudget = { remaining: number };

function sanitizeBlocks(
  value: unknown,
  visualBudget: VisualBudget
): Block[] {
  if (!Array.isArray(value)) return [];

  const blocks: Block[] = [];

  for (const raw of value) {
    if (blocks.length >= 10) break;

    const record = asRecord(raw);
    if (!record) continue;

    if (record.kind === "p") {
      const text = cleanText(record.text, 4000);
      if (text) {
        const spans: Span[] = [{ text }];
        blocks.push({ kind: "p", spans });
      }
      continue;
    }

    if (record.kind === "list") {
      const items = Array.isArray(record.items) ? record.items : [];
      const cleaned = items
        .map(listItemText)
        .filter(Boolean)
        .slice(0, 12);

      if (cleaned.length > 0) {
        blocks.push({
          kind: "list",
          ordered: Boolean(record.ordered),
          items: cleaned.map((text) => [{ text }]),
        });
      }
      continue;
    }

    if (record.kind === "quote") {
      const text = cleanText(record.text, 2000);
      if (text) {
        blocks.push({
          kind: "quote",
          text,
          attribution: cleanText(record.attribution, 160) || "Reference book",
        });
      }
      continue;
    }

    if (record.kind === "chart" || record.kind === "diagram") {
      if (visualBudget.remaining <= 0) continue;

      const visual =
        record.kind === "chart"
          ? sanitizeChart(record)
          : sanitizeDiagram(record);

      if (visual) {
        blocks.push(visual);
        visualBudget.remaining -= 1;
      }
    }
  }

  return blocks;
}

function normalizePage(value: unknown, allowed: Set<number>) {
  if (typeof value !== "string") return "";

  const match = /^(\d{1,5})\s*(?:[-–—]\s*(\d{1,5}))?$/.exec(value.trim());
  if (!match) return "";

  const first = Number(match[1]);
  const last = match[2] ? Number(match[2]) : first;

  if (first < 1 || last < first || last - first > 50) return "";

  for (let page = first; page <= last; page += 1) {
    if (!allowed.has(page)) return "";
  }

  return last === first ? String(first) : `${first}-${last}`;
}

function sanitizeCitations(
  value: unknown,
  allowedPages: Map<string, Set<number>>
): Citation[] {
  if (!Array.isArray(value)) return [];

  const citations: Citation[] = [];
  const seen = new Set<string>();

  for (const raw of value) {
    if (citations.length >= 10) break;

    const record = asRecord(raw);
    if (!record) continue;

    const bookId = typeof record.bookId === "string" ? record.bookId : "";
    const allowed = allowedPages.get(bookId);
    if (!allowed) continue;

    const page = normalizePage(record.page, allowed);
    if (!page) continue;

    const key = `${bookId}:${page}`;
    if (seen.has(key)) continue;

    seen.add(key);
    citations.push({ bookId, page });
  }

  return citations;
}

function sanitizeWorkedExamples(value: unknown): Block[] {
  if (!Array.isArray(value)) return [];

  const examples: Block[] = [];
  for (const raw of value) {
    if (examples.length >= 3) break;

    const record = asRecord(raw);
    if (!record) continue;

    const question = normalizeMathText(cleanText(record.question, 600));
    if (!question) continue;

    const rawSteps = Array.isArray(record.steps) ? record.steps : [];
    const steps: { text: string; equation?: string }[] = [];

    for (const rawStep of rawSteps) {
      if (steps.length >= 6) break;

      if (typeof rawStep === "string") {
        const text = cleanText(rawStep, 320);
        if (text) steps.push({ text });
        continue;
      }

      const stepRecord = asRecord(rawStep);
      if (!stepRecord) continue;

      const text = cleanText(stepRecord.text, 320);
      const equation = symbolizeMath(cleanText(stepRecord.equation, 240));
      if (!text && !equation) continue;

      steps.push(equation ? { text, equation } : { text });
    }

    const answer = normalizeMathText(cleanText(record.answer, 500));
    const legacySolution = cleanText(record.solution, 2500);

    if (steps.length === 0) {
      // Notes generated before structured steps still render their old answer.
      if (legacySolution) {
        examples.push({
          kind: "example",
          question,
          answer: answer || undefined,
          solution: legacySolution,
        });
      }
      continue;
    }

    examples.push({
      kind: "example",
      question,
      steps,
      answer: answer || undefined,
    });
  }

  return examples;
}

function sanitizePracticeQuestions(
  value: unknown,
  allowedPages: Map<string, Set<number>>
): { blocks: Block[]; citations: Citation[] } {
  if (!Array.isArray(value)) return { blocks: [], citations: [] };

  const blocks: Block[] = [];
  const citations: Citation[] = [];
  const seen = new Set<string>();
  const cited = new Set<string>();

  for (const raw of value) {
    if (blocks.length >= 4) break;

    const record = asRecord(raw);
    if (!record) continue;

    const question = normalizeMathText(cleanText(record.question, 700));
    if (!question) continue;

    const key = question.toLowerCase();
    if (seen.has(key)) continue;

    const bookId = typeof record.bookId === "string" ? record.bookId : "";
    const allowed = allowedPages.get(bookId);
    if (!allowed) continue;

    const page = normalizePage(record.page, allowed);
    if (!page) continue;

    seen.add(key);
    blocks.push({ kind: "practice", question, bookId, page });

    const citationKey = `${bookId}:${page}`;
    if (!cited.has(citationKey)) {
      cited.add(citationKey);
      citations.push({ bookId, page });
    }
  }

  return { blocks, citations };
}

function blockWordCount(block: Block) {
  const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

  if (block.kind === "p") {
    return block.spans.map((span) => words(span.text)).reduce((a, b) => a + b, 0);
  }
  if (block.kind === "quote") {
    return words(block.text);
  }
  if (block.kind === "example") {
    let total =
      words(block.question) +
      words(block.answer ?? "") +
      words(block.solution ?? "");

    for (const step of block.steps ?? []) {
      total += words(step.text) + words(step.equation ?? "");
    }

    return total;
  }
  if (block.kind === "practice") {
    return words(block.question);
  }
  if (block.kind === "chart") {
    return words(block.title) + words(block.caption ?? "");
  }
  if (block.kind === "diagram") {
    return (
      words(block.title) +
      words(block.caption ?? "") +
      block.steps.reduce(
        (total, step) => total + words(step.label) + words(step.detail ?? ""),
        0
      )
    );
  }
  return block.items
    .flat()
    .map((span) => words(span.text))
    .reduce((a, b) => a + b, 0);
}

export function sanitizeGeneratedNote(
  generated: GeneratedNote,
  allowedPages: Map<string, Set<number>>
): CleanNote {
  const rawSections = Array.isArray(generated.sections)
    ? generated.sections
    : [];
  const sections: CleanSection[] = [];
  // Keep the note readable: at most three charts or diagrams in total.
  const visualBudget: VisualBudget = { remaining: 3 };

  for (const raw of rawSections) {
    if (sections.length >= 10) break;

    const record = asRecord(raw);
    if (!record) continue;

    const heading = cleanText(record.heading, 180);
    const blocks = sanitizeBlocks(record.blocks, visualBudget);
    if (!heading || blocks.length === 0) continue;

    sections.push({
      heading,
      blocks,
      citations: sanitizeCitations(record.citations, allowedPages),
    });
  }

  // These two sections always sit at the end so examples and practice stay
  // separate from the explanatory content.
  const workedExamples = sanitizeWorkedExamples(generated.workedExamples);
  if (workedExamples.length > 0) {
    sections.push({
      heading: "Worked examples from the lecture",
      blocks: workedExamples,
      citations: [],
    });
  }

  const practice = sanitizePracticeQuestions(
    generated.practiceQuestions,
    allowedPages
  );
  if (practice.blocks.length > 0) {
    sections.push({
      heading: "Practice questions — try these yourself",
      blocks: practice.blocks,
      citations: practice.citations,
    });
  }

  let words = 0;
  for (const section of sections) {
    for (const block of section.blocks) words += blockWordCount(block);
  }

  const pageMap = new Map<string, Set<string>>();

  for (const section of sections) {
    for (const citation of section.citations) {
      const pages = pageMap.get(citation.bookId) ?? new Set<string>();
      pages.add(citation.page);
      pageMap.set(citation.bookId, pages);
    }
  }

  const sources = Array.from(pageMap.entries())
    .map(([bookId, pages]) => ({
      bookId,
      pages: Array.from(pages).sort((a, b) => Number(a) - Number(b)),
    }))
    .sort((a, b) => a.bookId.localeCompare(b.bookId));

  return {
    title: cleanText(generated.title, 160),
    subtitle: cleanText(generated.subtitle, 320),
    readMinutes: Math.max(3, Math.min(45, Math.ceil(words / 200))),
    sections,
    sources,
  };
}
