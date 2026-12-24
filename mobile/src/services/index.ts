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
import { prepareSearch } from '@shared/prepareSearch.ts';
import { GUJARATI_MEANING } from '../lib/features.ts';
import NetInfo from '@react-native-community/netinfo';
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
  onCleared: () => {
    searchIndex.clear();
    void kv.setItem('bg_no_auto_prepare', '1');
  },
});

export const settingsStore = createSettingsStore(kv);
export const bookmarksStore = createBookmarksStore(kv);
export const notesStore = createNotesStore(kv);
export const progressStore = createProgressStore(kv);

const NO_AUTO_PREPARE_KEY = 'bg_no_auto_prepare';
let autoPreparing = false;
// A download the user starts themselves switches background preparation back on after "Delete all".
downloads.subscribe(() => {
  if (downloads.getState().running && !autoPreparing) void kv.removeItem(NO_AUTO_PREPARE_KEY);
});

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
      // Gujarati meanings are not offered for now, so they are not searched either.
      if (GUJARATI_MEANING) for (const g of await gujarati.loadAllCached()) searchIndex.setGujarati(g.chapter, g.verse, g.text);
    } catch (err) {
      console.warn('[init] search index', err);
    }
    void content.refreshChapters();
    // Search covers every verse once they are on the device, so fetch them quietly in the background.
    // Someone who cleared their downloads is left alone until they download again.
    void (async () => {
      if (await kv.getItem(NO_AUTO_PREPARE_KEY)) return;
      autoPreparing = true;
      await prepareSearch(downloads, async () => {
        const s = await NetInfo.fetch();
        const expensive = (s.details as { isConnectionExpensive?: boolean } | null)?.isConnectionExpensive === true;
        return s.isConnected !== false && s.isInternetReachable !== false && !expensive;
      }).catch((err) => console.warn('[init] prepare search', err));
      autoPreparing = false;
    })();
  })();
}

export { loadDailyShloka, loadSearchHistory };
