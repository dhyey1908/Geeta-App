import type { AuthorKey, CommentaryOrTranslation } from './types.ts';

export type ContentKind = 'translation' | 'commentary';
export type ContentLang = 'hi' | 'en' | 'sa' | 'gu';
export type ApiField = 'ht' | 'et' | 'hc' | 'ec' | 'sc';

export interface FieldMeta {
  kind: ContentKind;
  lang: ContentLang;
}

export interface AuthorInfo {
  key: AuthorKey;
  /** Name shown in the UI. */
  name: string;
  /** Name exactly as returned by the API (used for attribution). */
  apiName: string;
  /** Per-field overrides of the default field meaning. */
  fieldOverrides?: Partial<Record<ApiField, FieldMeta>>;
}

/**
 * Default meaning of an API field. Verified against live responses (2026-12-01):
 *  ht = Hindi translation of the verse, et = English translation of the verse,
 *  hc/ec = Hindi / English commentary, sc = Sanskrit commentary.
 */
export const DEFAULT_FIELD_META: Record<ApiField, FieldMeta> = {
  ht: { kind: 'translation', lang: 'hi' },
  et: { kind: 'translation', lang: 'en' },
  hc: { kind: 'commentary', lang: 'hi' },
  ec: { kind: 'commentary', lang: 'en' },
  sc: { kind: 'commentary', lang: 'sa' },
};

/** Authors whose ht/et fields are renderings of the *commentary* (bhashya), not of the verse. */
const COMMENTARY_RENDERING: Partial<Record<ApiField, FieldMeta>> = {
  ht: { kind: 'commentary', lang: 'hi' },
  et: { kind: 'commentary', lang: 'en' },
};

export const AUTHORS: Record<AuthorKey, AuthorInfo> = {
  tej: { key: 'tej', name: 'Swami Tejomayananda', apiName: 'Swami Tejomayananda' },
  siva: { key: 'siva', name: 'Swami Sivananda', apiName: 'Swami Sivananda' },
  purohit: { key: 'purohit', name: 'Shri Purohit Swami', apiName: 'Shri Purohit Swami' },
  chinmay: { key: 'chinmay', name: 'Swami Chinmayananda', apiName: 'Swami Chinmayananda' },
  san: { key: 'san', name: 'Dr. S. Sankaranarayan', apiName: 'Dr.S.Sankaranarayan' },
  adi: { key: 'adi', name: 'Swami Adidevananda', apiName: 'Swami Adidevananda' },
  gambir: { key: 'gambir', name: 'Swami Gambirananda', apiName: 'Swami Gambirananda' },
  madhav: { key: 'madhav', name: 'Sri Madhvacharya', apiName: 'Sri Madhavacharya' },
  anand: { key: 'anand', name: 'Sri Anandagiri', apiName: 'Sri Anandgiri' },
  rams: { key: 'rams', name: 'Swami Ramsukhdas', apiName: 'Swami Ramsukhdas' },
  raman: { key: 'raman', name: 'Sri Ramanujacharya', apiName: 'Sri Ramanuja', fieldOverrides: COMMENTARY_RENDERING },
  abhinav: { key: 'abhinav', name: 'Sri Abhinavagupta', apiName: 'Sri Abhinav Gupta', fieldOverrides: COMMENTARY_RENDERING },
  sankar: { key: 'sankar', name: 'Adi Shankaracharya', apiName: 'Sri Shankaracharya', fieldOverrides: COMMENTARY_RENDERING },
  jaya: { key: 'jaya', name: 'Sri Jayatirtha', apiName: 'Sri Jayatritha' },
  vallabh: { key: 'vallabh', name: 'Sri Vallabhacharya', apiName: 'Sri Vallabhacharya' },
  ms: { key: 'ms', name: 'Sri Madhusudana Sarasvati', apiName: 'Sri Madhusudan Saraswati' },
  srid: { key: 'srid', name: 'Sri Sridhara Swami', apiName: 'Sri Sridhara Swami' },
  dhan: { key: 'dhan', name: 'Sri Dhanapati', apiName: 'Sri Dhanpati' },
  venkat: { key: 'venkat', name: 'Sri Venkatanatha (Vedanta Desika)', apiName: 'Vedantadeshikacharya Venkatanatha' },
  puru: { key: 'puru', name: 'Sri Purushottamji', apiName: 'Sri Purushottamji' },
  neel: { key: 'neel', name: 'Sri Nilakantha', apiName: 'Sri Neelkanth' },
  prabhu: { key: 'prabhu', name: 'A.C. Bhaktivedanta Swami Prabhupada', apiName: 'A.C. Bhaktivedanta Swami Prabhupada' },
};

export const AUTHOR_KEYS = Object.keys(AUTHORS) as AuthorKey[];

/**
 * What the app shows, and from whom. The API returns many authors; only these fields are read, at the
 * single place verse content is read, so no screen can show anything else. Names are never shown on the
 * verse screens (credits are in Settings > About).
 *  - rams: Hindi translation and Hindi commentary (Gita Press, Gorakhpur).
 *  - siva: English translation only (his commentary is not used).
 */
export const SOURCE_FIELDS: Partial<Record<AuthorKey, readonly ApiField[]>> = {
  rams: ['ht', 'hc'],
  siva: ['et'],
};
export const SOURCE_AUTHOR_KEYS = Object.keys(SOURCE_FIELDS) as AuthorKey[];

/**
 * Used only when the main translator skipped a verse ("... did not comment on this sloka"): the first of
 * these with real text is shown instead, so a verse never opens with an empty meaning. Translations only.
 */
export const FALLBACK_TRANSLATION_FIELDS: Partial<Record<AuthorKey, readonly ApiField[]>> = {
  tej: ['ht'],
  purohit: ['et'],
  gambir: ['et'],
  adi: ['et'],
  prabhu: ['et'],
};

export const LANG_LABEL: Record<ContentLang, string> = {
  hi: 'Hindi',
  en: 'English',
  sa: 'Sanskrit',
  gu: 'Gujarati',
};

export const LANG_NATIVE_LABEL: Record<ContentLang, string> = {
  hi: 'हिन्दी',
  en: 'English',
  sa: 'संस्कृत',
  gu: 'ગુજરાતી',
};

export const API_FIELDS: readonly ApiField[] = ['ht', 'et', 'hc', 'ec', 'sc'];

export function fieldMeta(author: AuthorKey, field: ApiField): FieldMeta {
  return AUTHORS[author].fieldOverrides?.[field] ?? DEFAULT_FIELD_META[field];
}

export function isAuthorKey(value: unknown): value is AuthorKey {
  return typeof value === 'string' && value in AUTHORS;
}

export function authorBlockFields(block: CommentaryOrTranslation): ApiField[] {
  return API_FIELDS.filter((f) => typeof block[f] === 'string' && (block[f] as string).trim().length > 0);
}
