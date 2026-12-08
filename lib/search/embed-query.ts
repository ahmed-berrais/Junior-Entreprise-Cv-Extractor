// S2-13 · The embedding of a search query, from Gemini. It must match the profile embeddings made by
// the worker (worker/cv_worker/ai/embed.py) exactly, or search by meaning returns nonsense:
// same model (GEMINI_EMBED_MODEL, the only one: CLAUDE.md rule 1), 1,024 numbers, normalised to length 1.
// The difference: queries use RETRIEVAL_QUERY, profiles RETRIEVAL_DOCUMENT (that's how Gemini wants it).
//
// A recruiter is waiting, so this stays fast: at most two calls, each inside the same short timeout.
// When it fails, search goes on with words only (lib/search/run-search.ts). Called from the API route
// only: the key never leaves the server. Never log the query or the error body: it can quote the request.
//
// Several free keys (GEMINI_EMBED_API_KEY, _2, _3, ...) are tried in turn: when one is out of quota
// (402, or 429 on the free tier) the next one takes over and stays the one we start from, so later
// searches do not pay a wasted call to rediscover the same spent key (Ahmed, 02-11).

export const EMBED_DIMENSIONS = 1024;
export const EMBED_TIMEOUT_MS = 3000;
// Out of quota on this key. Another key fixes it; waiting does not, so we never sleep here.
const OUT_OF_QUOTA = [402, 429];

export class EmbedFailed extends Error {}

/** The free embedding keys in order. A gap ends the list, so a typo cannot silently hide a key. */
export function embedKeys(): string[] {
  const keys: string[] = [];
  const first = process.env.GEMINI_EMBED_API_KEY;
  if (first) {
    keys.push(first);
    for (let n = 2; ; n++) {
      const next = process.env[`GEMINI_EMBED_API_KEY_${n}`];
      if (!next) break;
      keys.push(next);
    }
    return keys;
  }
  // Local and CI run on one key. In production this is never the paid extraction key:
  // the VM sets GEMINI_EMBED_API_KEY* above (CLAUDE.md, own build).
  return process.env.GEMINI_API_KEY ? [process.env.GEMINI_API_KEY] : [];
}

// Which key to start from. Module-level so a spent key is skipped by the next search too.
let keyCursor = 0;

/** Tests only: forget which key we were using. Production never resets; that is the point. */
export function __resetKeyCursor(): void {
  keyCursor = 0;
}

export async function embedQuery(
  text: string,
  { fetchFn = fetch, timeoutMs = EMBED_TIMEOUT_MS }: { fetchFn?: typeof fetch; timeoutMs?: number } = {},
): Promise<number[]> {
  const keys = embedKeys();
  if (!keys.length) throw new EmbedFailed("no embedding key is set");
  const model = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";

  let response: Response | null = null;
  // Two tries at most: the first key, and one more if that key is out of quota.
  for (let tries = 0; tries < Math.min(2, keys.length); tries++) {
    const index = keyCursor % keys.length;
    let attempt: Response;
    try {
      attempt = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": keys[index] },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          taskType: "RETRIEVAL_QUERY",
          outputDimensionality: EMBED_DIMENSIONS,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new EmbedFailed(e instanceof Error && e.name === "TimeoutError" ? "timed out" : "network error");
    }
    if (OUT_OF_QUOTA.includes(attempt.status)) {
      keyCursor = (index + 1) % keys.length; // pass to the next key, and start there next time
      response = attempt;
      continue;
    }
    keyCursor = index; // this one works: keep it
    response = attempt;
    break;
  }
  if (!response) throw new EmbedFailed("no embedding key answered");
  if (!response.ok) throw new EmbedFailed(`HTTP ${response.status}`);

  const body = await response.json().catch(() => null);
  const values: unknown = body?.embedding?.values;
  if (!Array.isArray(values) || values.length !== EMBED_DIMENSIONS || !values.every(Number.isFinite)) {
    throw new EmbedFailed(`expected ${EMBED_DIMENSIONS} numbers`);
  }
  // Gemini only returns unit-length vectors at full size (3,072); cut to 1,024 they must be normalised.
  const norm = Math.hypot(...values);
  if (!norm) throw new EmbedFailed("empty vector");
  return values.map((v: number) => v / norm);
}
