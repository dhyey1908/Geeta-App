import type { AppSettings, FontSize, ThemePreference, TranslationLanguage } from './types.ts';
import { isAuthorKey } from './authors.ts';
import type { PersistedStore, KeyValueStore } from './storage.ts';
import { createPersistedStore } from './storage.ts';
import { STORAGE_KEYS } from './constants.ts';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  sanskritFontSize: 'base',
  translationFontSize: 'base',
  preferredLanguage: 'hi',
  commentaryAuthor: 'rams',
  showTransliteration: true,
  visibleTranslations: { hi: true, gu: true, en: true },
  notifications: { enabled: false, hour: 8, minute: 0 },
};

export const FONT_SIZES: readonly FontSize[] = ['sm', 'base', 'lg', 'xl'];
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark', 'sepia'];
export const TRANSLATION_LANGUAGES: readonly TranslationLanguage[] = ['hi', 'gu', 'en'];

export const FONT_SCALE: Record<FontSize, number> = { sm: 0.88, base: 1, lg: 1.2, xl: 1.45 };
export const FONT_SIZE_LABEL: Record<FontSize, string> = { sm: 'Small', base: 'Default', lg: 'Large', xl: 'XL' };
export const THEME_LABEL: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  sepia: 'Sepia',
};

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function int(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

/** Validate unknown stored data field-by-field; unknown/invalid fields fall back to defaults. */
export function migrateSettings(raw: unknown): AppSettings {
  const d = DEFAULT_SETTINGS;
  if (!raw || typeof raw !== 'object') return { ...d, visibleTranslations: { ...d.visibleTranslations }, notifications: { ...d.notifications } };
  const r = raw as Record<string, unknown>;
  const vt = (r.visibleTranslations ?? {}) as Record<string, unknown>;
  const n = (r.notifications ?? {}) as Record<string, unknown>;
  const visibleTranslations = {
    hi: bool(vt.hi, d.visibleTranslations.hi),
    gu: bool(vt.gu, d.visibleTranslations.gu),
    en: bool(vt.en, d.visibleTranslations.en),
  };
  // At least one translation must stay visible.
  if (!visibleTranslations.hi && !visibleTranslations.gu && !visibleTranslations.en) {
    visibleTranslations.hi = true;
  }
  return {
    theme: pick(r.theme, THEME_PREFERENCES, d.theme),
    sanskritFontSize: pick(r.sanskritFontSize, FONT_SIZES, d.sanskritFontSize),
    translationFontSize: pick(r.translationFontSize, FONT_SIZES, d.translationFontSize),
    preferredLanguage: pick(r.preferredLanguage, TRANSLATION_LANGUAGES, d.preferredLanguage),
    commentaryAuthor: isAuthorKey(r.commentaryAuthor) ? r.commentaryAuthor : d.commentaryAuthor,
    showTransliteration: bool(r.showTransliteration, d.showTransliteration),
    visibleTranslations,
    notifications: {
      enabled: bool(n.enabled, d.notifications.enabled),
      hour: int(n.hour, 0, 23, d.notifications.hour),
      minute: int(n.minute, 0, 59, d.notifications.minute),
    },
  };
}

export type SettingsStore = PersistedStore<AppSettings>;

export function createSettingsStore(kv: KeyValueStore): SettingsStore {
  return createPersistedStore<AppSettings>({
    key: STORAGE_KEYS.settings,
    kv,
    defaults: () => migrateSettings(null),
    migrate: migrateSettings,
  });
}

/** Patch helper that keeps the "at least one translation visible" invariant. */
export function patchSettings(prev: AppSettings, patch: Partial<AppSettings>): AppSettings {
  return migrateSettings({ ...prev, ...patch });
}

/** Ordered list of visible translation languages, preferred language first. */
export function orderedTranslationLanguages(settings: AppSettings): TranslationLanguage[] {
  const ordered = [settings.preferredLanguage, ...TRANSLATION_LANGUAGES.filter((l) => l !== settings.preferredLanguage)];
  return ordered.filter((l) => settings.visibleTranslations[l]);
}
