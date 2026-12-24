// Single place where the shared services are wired to the mobile storage adapters.
import { createBookmarksStore } from '@shared/bookmarks.ts';
import { createContentService, createDownloadManager } from '@shared/content.ts';
import { createGujaratiService } from '@shared/gujarati.ts';
import { createNotesStore } from '@shared/notes.ts';
import { createProgressStore } from '@shared/progress.ts';
import { createSearchIndex, loadSearchHistory } from '@shared/search.ts';
import { createSettingsStore } from '@shared/settings.ts';
import { loadDailyShloka } from '@shared/daily.ts';
import { migrateNumbering } from '@shared/numberingMigration.ts';
import { purgeStaleAudio } from '@shared/audioMigration.ts';
import { audioStore } from '../lib/audioLibrary.ts';
import { createAsyncStorageKV } from '../storage/kv.ts';
import { createSqliteContentStore } from '../storage/contentStore.ts';

export const kv = createAsyncStorageKV();
export const contentStore = createSqliteContentStore();
export const searchIndex = createSearchIndex();

export const content = createContentService({
  store: contentStore,
  kv,
  onVerseStored: (verse) => searchIndex.add(verse),
});
export const gujarati = createGujaratiService({ kv });
export const downloads = createDownloadManager(content, {
  onChapterDeleted: (chapter) => searchIndex.removeChapter(chapter),
  onCleared: () => searchIndex.clear(),
});

export const settingsStore = createSettingsStore(kv);
export const bookmarksStore = createBookmarksStore(kv);
export const notesStore = createNotesStore(kv);
export const progressStore = createProgressStore(kv);

/** Hydrate persisted state, open the content store and start the background search index. */
export async function initServices(): Promise<void> {
  // Data saved before Gita Press numbering moves to the new chapter 13 verse numbers before anything reads it.
  await migrateNumbering(kv).catch((err) => console.warn('[init] numbering migration', err));
  // Saved recordings of the previous audio library would play before the new ones; drop them once.
  await purgeStaleAudio(kv, audioStore).catch((err) => console.warn('[init] audio cache', err));
  await Promise.all([
    settingsStore.hydrate(),
    bookmarksStore.hydrate(),
    notesStore.hydrate(),
    progressStore.hydrate(),
    contentStore.init().catch((err) => console.warn('[init] content store', err)),
  ]);
  // Build the local search index without blocking first paint.
  void (async () => {
    try {
      await contentStore.forEachVerse((verse) => searchIndex.add(verse));
      for (const g of await gujarati.loadAllCached()) searchIndex.setGujarati(g.chapter, g.verse, g.text);
    } catch (err) {
      console.warn('[init] search index', err);
    }
    void content.refreshChapters();
  })();
}

export { loadDailyShloka, loadSearchHistory };
