/** Minimal server-side client for the Gemini generateContent API. */

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  error?: { message?: string; status?: string };
  promptFeedback?: { blockReason?: string };
};

export class AiNotConfiguredError extends Error {}

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status = 502
  ) {
    super(message);
  }
}

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 115_000;

function friendlyError(status: number, detail: string | undefined) {
  const suffix = detail ? ` (${detail})` : "";

  if (status === 400) {
    return `Gemini rejected the request. Check that GEMINI_API_KEY is valid${suffix}.`;
  }
  if (status === 401 || status === 403) {
    return "The Gemini API key was rejected. Check GEMINI_API_KEY in .env.local.";
  }
  if (status === 404) {
    return `The configured Gemini model was not found. Set GEMINI_MODEL to a model your key can use${suffix}.`;
  }
  if (status === 429) {
    return "Gemini's rate limit was reached. Wait a moment, then try again.";
  }
  if (status >= 500) {
    return "Gemini is temporarily unavailable. Please try again in a minute.";
  }

  return `Gemini could not generate the note${suffix}.`;
}

export async function generateJson<T>(options: {
  system: string;
  parts: GeminiPart[];
  schema: Record<string, unknown>;
  maxOutputTokens?: number;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new AiNotConfiguredError(
      "AI note generation is not configured yet. Add GEMINI_API_KEY to .env.local, then restart the dev server."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  let response: Response;

  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.system }] },
          contents: [{ role: "user", parts: options.parts }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: options.maxOutputTokens ?? 16384,
            responseMimeType: "application/json",
            responseSchema: options.schema,
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new AiRequestError(
        "The AI took too long to write this note. Try a shorter summary or fewer books.",
        504
      );
    }
    throw new AiRequestError(
      "Lumen could not reach Gemini. Check the server's internet connection and try again."
    );
  }

  const data = (await response.json().catch(() => null)) as GeminiResponse | null;

  if (!response.ok) {
    console.error(
      `[lumen] Gemini ${response.status}: ${data?.error?.message ?? "unknown error"}`
    );
    throw new AiRequestError(
      friendlyError(response.status, data?.error?.message?.slice(0, 240)),
      response.status === 429 ? 503 : 502
    );
  }

  const candidate = data?.candidates?.[0];

  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new AiRequestError(
      "The note was too long for the AI to finish. Try a shorter lecture summary."
    );
  }

  const text = candidate?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "PROHIBITED_CONTENT") {
      throw new AiRequestError(
        "Gemini blocked this content. Rephrase the lecture summary and try again."
      );
    }
    throw new AiRequestError(
      `Gemini returned an empty response${
        data?.promptFeedback?.blockReason
          ? ` (${data.promptFeedback.blockReason})`
          : ""
      }. Please try again.`
    );
  }

  const parsed = parseJsonObject<T>(text);
  if (parsed !== null) return parsed;

  console.error(
    `[lumen] Gemini JSON parse failed (${text.length} chars, finish=${candidate?.finishReason ?? "unknown"}): ${text.slice(0, 500)}`
  );
  throw new AiRequestError(
    "The AI response could not be read. Please generate the note again."
  );
}

/**
 * Gemini normally returns clean JSON with responseSchema, but a long response
 * can still arrive with code fences, a trailing comma, or an unescaped
 * newline. Try a few safe repairs before giving up.
 */
function parseJsonObject<T>(raw: string): T | null {
  const candidates = new Set<string>();
  const trimmed = raw.trim();
  candidates.add(trimmed);

  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  candidates.add(withoutFence);

  const firstBrace = withoutFence.indexOf("{");
  const lastBrace = withoutFence.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.add(withoutFence.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of [...candidates]) {
    candidates.add(candidate.replace(/,\s*([}\]])/g, "$1"));
    candidates.add(
      candidate.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ")
    );
  }

  for (const candidate of candidates) {
    try {
      const value = JSON.parse(candidate) as unknown;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        return value as T;
      }
    } catch {
      // Try the next repair.
    }
  }

  return null;
}

