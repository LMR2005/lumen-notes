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

export type AiRequestErrorCode =
  | "input_too_large"
  | "output_too_long"
  | "rate_limit"
  | "generic";

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status = 502,
    readonly code: AiRequestErrorCode = "generic"
  ) {
    super(message);
  }
}

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 115_000;

// The configured model intermittently answers 503 "high demand" for large
// note requests. Retry those briefly instead of failing the user's generation.
const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [450, 1200];
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function retryDelayMs(response: Response | null, attempt: number) {
  const retryAfter = response?.headers.get("retry-after");

  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) {
      return Math.min(5000, Math.max(0, seconds * 1000));
    }
    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) {
      return Math.min(5000, Math.max(0, retryAt - Date.now()));
    }
  }

  return RETRY_DELAYS_MS[attempt - 1] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
}

function friendlyError(
  status: number,
  detail: string | undefined
): { message: string; code: AiRequestErrorCode } {
  const lower = (detail ?? "").toLowerCase();
  const suffix = detail ? ` (${detail})` : "";

  if (status === 400) {
    const inputTooLarge =
      lower.includes("too long") ||
      lower.includes("too large") ||
      lower.includes("token count") ||
      lower.includes("tokens exceed") ||
      lower.includes("exceeds the limit") ||
      lower.includes("payload size") ||
      lower.includes("request payload") ||
      lower.includes("input is too") ||
      lower.includes("content is too");

    if (inputTooLarge) {
      return {
        message:
          "The lecture material is too long for the AI to process in one go. Lumen will split it into linked notes.",
        code: "input_too_large",
      };
    }

    return {
      message: `Gemini rejected the request. Check that GEMINI_API_KEY is valid${suffix}.`,
      code: "generic",
    };
  }
  if (status === 401 || status === 403) {
    return {
      message:
        "The Gemini API key was rejected. Check GEMINI_API_KEY in .env.local.",
      code: "generic",
    };
  }
  if (status === 404) {
    return {
      message: `The configured Gemini model was not found. Set GEMINI_MODEL to a model your key can use${suffix}.`,
      code: "generic",
    };
  }
  if (status === 429) {
    return {
      message: "Gemini's rate limit was reached. Wait a moment, then try again.",
      code: "rate_limit",
    };
  }
  if (status >= 500) {
    return {
      message: "Gemini is temporarily unavailable. Please try again in a minute.",
      code: "generic",
    };
  }

  return {
    message: `Gemini could not generate the note${suffix}.`,
    code: "generic",
  };
}

export async function generateJson<T>(options: {
  system: string;
  parts: GeminiPart[];
  schema: Record<string, unknown>;
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new AiNotConfiguredError(
      "AI note generation is not configured yet. Add GEMINI_API_KEY to .env.local, then restart the dev server."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  let response: Response | null = null;
  let data: GeminiResponse | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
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
          signal: AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS),
        }
      );
      data = (await response.json().catch(() => null)) as GeminiResponse | null;
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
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

      console.warn(
        `[lumen] Gemini request failed (attempt ${attempt}/${MAX_ATTEMPTS}); retrying: ${String(error)}`
      );
      await sleep(retryDelayMs(null, attempt));
      continue;
    }

    if (response.ok) break;

    const status = response.status;
    const detail = data?.error?.message;

    if (!RETRYABLE_STATUSES.has(status) || attempt === MAX_ATTEMPTS) {
      console.error(`[lumen] Gemini ${status}: ${detail ?? "unknown error"}`);
      const friendly = friendlyError(status, detail?.slice(0, 240));
      throw new AiRequestError(
        friendly.message,
        status === 429 ? 503 : 502,
        friendly.code
      );
    }

    const delay = retryDelayMs(response, attempt);
    console.warn(
      `[lumen] Gemini ${status}: ${detail ?? "unknown error"}; retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_ATTEMPTS})`
    );
    await sleep(delay);
  }

  if (!response) {
    throw new AiRequestError(
      "Lumen could not reach Gemini. Check the server's internet connection and try again."
    );
  }

  const candidate = data?.candidates?.[0];

  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new AiRequestError(
      "The note was too long for the AI to finish. Try a shorter lecture summary, fewer reference books, or a shorter slide deck (split long slides into parts).",
      502,
      "output_too_long"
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

