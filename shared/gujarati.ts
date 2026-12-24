// Gujarati machine translation service (MyMemory, free tier, no key).
//
// Improvements over the original implementation:
//  * MyMemory limits a query to ~500 BYTES; Devanagari is 3 bytes per character, so long
//    verses used to fail and the error text ("QUERY LENGTH LIMIT EXCEEDED...") was cached
//    as if it were a translation. We now split text into sentence-aware chunks.
//  * Quota / error messages arrive as normal-looking text with HTTP 200; they are detected
//    and are never cached as a translation.
//  * Concurrent requests for the same verse share one network call; transient failures
//    are retried with exponential backoff; rate limiting triggers a cooldown.
//  * Existing cache entries (key `bg_gu_<chapter>_<verse>`, plain string) are reused (chapter 13 uses `_gp` keys, see numbering.ts)
//    after being validated.

import type { KeyValueStore } from './storage.ts';
import { MYMEMORY_URL, NETWORK_TIMEOUT_MS, STORAGE_KEYS, gujaratiCacheKey } from './constants.ts';
import { chunkByBytes } from './text.ts';

export const GUJARATI_MAX_CHUNK_BYTES = 420;
export const MACHINE_TRANSLATION_LABEL = 'Machine-translated from Hindi (MyMemory). May be inaccurate; not a scholarly translation.';
export const GUJARATI_UNAVAILABLE = 'અનુવાદ ઉપલબ્ધ નથી.';

export type GujaratiFailureReason = 'rate_limit' | 'network' | 'invalid' | 'no_source';

export type GujaratiResult =
  | { ok: true; text: string; fromCache: boolean }
  | { ok: false; reason: GujaratiFailureReason; message: string };

const GUJARATI_SCRIPT = /[઀-૿]/;
const ERROR_MARKERS = /MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT|INVALID LANGUAGE|NO QUERY SPECIFIED|YOU USED ALL AVAILABLE|IS AN INVALID TARGET|IS AN INVALID SOURCE/i;
const QUOTA_MARKERS = /MYMEMORY WARNING|YOU USED ALL AVAILABLE/i;

/**
 * The translation service sometimes leaves a Sanskrit term in Devanagari ("સાંख्યયોગ"). Gujarati letters sit
 * at a fixed offset from Devanagari, so any stray letters and signs are rewritten in Gujarati script.
 */
export function cleanGujarati(text: string): string {
  return text.replace(/[\u0901-\u0963]/gu, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x180));
}

/** True when `text` looks like a real Gujarati translation rather than an API error message. */
export function isUsableGujarati(text: unknown): text is string {
  return typeof text === 'string' && text.trim().length > 0 && GUJARATI_SCRIPT.test(text) && !ERROR_MARKERS.test(text);
}

export interface GujaratiServiceOptions {
  kv: KeyValueStore;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  maxRetries?: number;
  retryBaseMs?: number;
  rateLimitCooldownMs?: number;
}

export interface GujaratiService {
  getCached(chapter: number, verse: number): Promise<string | null>;
  translate(chapter: number, verse: number, hindiText: string, options?: { force?: boolean }): Promise<GujaratiResult>;
  /** All validated cached translations (used to include Gujarati in the search index). */
  loadAllCached(): Promise<Array<{ chapter: number; verse: number; text: string }>>;
}

type ChunkResult = { ok: true; text: string } | { ok: false; reason: GujaratiFailureReason; message: string };

export function createGujaratiService(options: GujaratiServiceOptions): GujaratiService {
  const kv = options.kv;
  const fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = options.now ?? (() => Date.now());
  const maxRetries = options.maxRetries ?? 2;
  const retryBaseMs = options.retryBaseMs ?? 600;
  const cooldownMs = options.rateLimitCooldownMs ?? 10 * 60 * 1000;

  const inflight = new Map<string, Promise<GujaratiResult>>();
  let blockedUntil = 0;

  async function getCached(chapter: number, verse: number): Promise<string | null> {
    const key = gujaratiCacheKey(chapter, verse);
    try {
      const cached = await kv.getItem(key);
      if (cached == null) return null;
      if (isUsableGujarati(cached)) return cleanGujarati(cached);
      // Earlier versions cached API error text as a translation. Drop it.
      await kv.removeItem(key);
    } catch {
      /* storage problems must never break reading */
    }
    return null;
  }

  async function requestChunk(chunk: string): Promise<ChunkResult> {
    let lastMessage = 'Translation service is unreachable.';
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) await sleep(retryBaseMs * 2 ** (attempt - 1));
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS) : null;
      try {
        const url = `${MYMEMORY_URL}?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent('hi|gu')}`;
        const res = await fetchFn(url, controller ? { signal: controller.signal } : undefined);
        if (res.status === 429) {
          return { ok: false, reason: 'rate_limit', message: 'Translation limit reached. Please try again later.' };
        }
        if (!res.ok) {
          lastMessage = `Translation service returned status ${res.status}.`;
          if (res.status >= 500) continue; // transient
          return { ok: false, reason: 'invalid', message: lastMessage };
        }
        const data = (await res.json()) as { responseStatus?: number | string; responseData?: { translatedText?: unknown } };
        const translated = data?.responseData?.translatedText;
        const status = Number(data?.responseStatus ?? 200);
        if (status === 429 || (typeof translated === 'string' && QUOTA_MARKERS.test(translated))) {
          return { ok: false, reason: 'rate_limit', message: 'Daily free translation limit reached. Please try again later.' };
        }
        if (status >= 500) {
          lastMessage = 'Translation service is temporarily unavailable.';
          continue;
        }
        if (!isUsableGujarati(translated)) {
          return { ok: false, reason: 'invalid', message: 'The translation service did not return a usable Gujarati translation.' };
        }
        return { ok: true, text: cleanGujarati(translated.trim()) };
      } catch {
        lastMessage = 'Could not reach the translation service. Check your connection.';
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return { ok: false, reason: 'network', message: lastMessage };
  }

  async function run(chapter: number, verse: number, hindiText: string, force: boolean): Promise<GujaratiResult> {
    const cached = await getCached(chapter, verse);
    if (cached) return { ok: true, text: cached, fromCache: true };

    const source = hindiText.trim();
    if (!source) {
      return { ok: false, reason: 'no_source', message: 'No Hindi source text is available to translate.' };
    }
    if (!force && now() < blockedUntil) {
      const minutes = Math.max(1, Math.ceil((blockedUntil - now()) / 60000));
      return { ok: false, reason: 'rate_limit', message: `Translation limit reached. Try again in about ${minutes} min.` };
    }

    const parts: string[] = [];
    for (const chunk of chunkByBytes(source, GUJARATI_MAX_CHUNK_BYTES)) {
      const result = await requestChunk(chunk);
      if (!result.ok) {
        if (result.reason === 'rate_limit') blockedUntil = now() + cooldownMs;
        return result; // nothing is cached on failure
      }
      parts.push(result.text);
    }
    const text = parts.join(' ');
    if (!isUsableGujarati(text)) {
      return { ok: false, reason: 'invalid', message: 'The translation service did not return a usable Gujarati translation.' };
    }
    try {
      await kv.setItem(gujaratiCacheKey(chapter, verse), text);
    } catch {
      /* cache is best-effort */
    }
    return { ok: true, text, fromCache: false };
  }

  return {
    getCached,
    translate(chapter, verse, hindiText, opts) {
      const key = `${chapter}.${verse}`;
      const existing = inflight.get(key);
      if (existing) return existing; // request deduplication
      const promise = run(chapter, verse, hindiText, opts?.force ?? false).finally(() => {
        inflight.delete(key);
      });
      inflight.set(key, promise);
      return promise;
    },
    async loadAllCached() {
      const out: Array<{ chapter: number; verse: number; text: string }> = [];
      let keys: string[] = [];
      try {
        keys = await kv.getAllKeys();
      } catch {
        return out;
      }
      const prefix = STORAGE_KEYS.gujaratiPrefix;
      for (const key of keys) {
        if (!key.startsWith(prefix)) continue;
        const m = /^(\d+)_(\d+)(?:_gp)?$/.exec(key.slice(prefix.length));
        if (!m) continue;
        // Entries saved under an older numbering (no longer the current key) are ignored.
        if (gujaratiCacheKey(Number(m[1]), Number(m[2])) !== key) continue;
        const text = await getCached(Number(m[1]), Number(m[2]));
        if (text) out.push({ chapter: Number(m[1]), verse: Number(m[2]), text });
      }
      return out;
    },
  };
}
