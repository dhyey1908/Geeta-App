import type { Note } from './types.ts';
import type { KeyValueStore, PersistedStore } from './storage.ts';
import { createPersistedStore, generateId } from './storage.ts';
import { STORAGE_KEYS, isValidVerseRef } from './constants.ts';
import { normalizeText } from './text.ts';

export interface NotesState {
  version: 1;
  items: Note[];
}

export type NoteSort = 'recent' | 'oldest' | 'verse';

export function migrateNotes(raw: unknown): NotesState {
  const source = Array.isArray(raw) ? raw : (raw as { items?: unknown } | null)?.items;
  const items: Note[] = [];
  const ids = new Set<string>();
  if (Array.isArray(source)) {
    for (const entry of source) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.chapter !== 'number' || typeof e.verse !== 'number' || typeof e.text !== 'string') continue;
      if (!isValidVerseRef(e.chapter, e.verse)) continue;
      const created = typeof e.createdAt === 'number' ? e.createdAt : typeof e.timestamp === 'number' ? e.timestamp : 0;
      let id = typeof e.id === 'string' && e.id ? e.id : generateId('note');
      while (ids.has(id)) id = generateId('note');
      ids.add(id);
      items.push({
        id,
        chapter: e.chapter,
        verse: e.verse,
        text: e.text,
        createdAt: created,
        updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : created,
      });
    }
  }
  return { version: 1, items };
}

export function addNote(
  state: NotesState,
  ref: { chapter: number; verse: number; text: string },
  now: number = Date.now(),
): NotesState {
  const text = ref.text.trim();
  if (!text || !isValidVerseRef(ref.chapter, ref.verse)) return state;
  const note: Note = { id: generateId('note'), chapter: ref.chapter, verse: ref.verse, text, createdAt: now, updatedAt: now };
  return { ...state, items: [note, ...state.items] };
}

export function updateNote(state: NotesState, id: string, text: string, now: number = Date.now()): NotesState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  let changed = false;
  const items = state.items.map((n) => {
    if (n.id !== id || n.text === trimmed) return n;
    changed = true;
    return { ...n, text: trimmed, updatedAt: now };
  });
  return changed ? { ...state, items } : state;
}

export function deleteNote(state: NotesState, id: string): NotesState {
  if (!state.items.some((n) => n.id === id)) return state;
  return { ...state, items: state.items.filter((n) => n.id !== id) };
}

export function notesForVerse(state: NotesState, chapter: number, verse: number): Note[] {
  return state.items
    .filter((n) => n.chapter === chapter && n.verse === verse)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function sortNotes(items: readonly Note[], mode: NoteSort): Note[] {
  const copy = [...items];
  switch (mode) {
    case 'oldest':
      return copy.sort((a, b) => a.createdAt - b.createdAt);
    case 'verse':
      return copy.sort((a, b) => a.chapter - b.chapter || a.verse - b.verse || b.updatedAt - a.updatedAt);
    default:
      return copy.sort((a, b) => b.updatedAt - a.updatedAt);
  }
}

export function filterNotes(items: readonly Note[], query: string): Note[] {
  const q = normalizeText(query);
  if (!q) return [...items];
  return items.filter((n) => {
    const hay = normalizeText(`${n.chapter}.${n.verse} chapter ${n.chapter} verse ${n.verse} ${n.text}`);
    return q.split(' ').every((t) => hay.includes(t));
  });
}

export type NotesStore = PersistedStore<NotesState>;

export function createNotesStore(kv: KeyValueStore): NotesStore {
  return createPersistedStore<NotesState>({
    key: STORAGE_KEYS.notes,
    kv,
    defaults: () => ({ version: 1, items: [] }),
    migrate: migrateNotes,
  });
}
