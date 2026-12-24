// Offline audio: a platform-neutral store interface plus the chapter downloader built on it.
// Web keeps files in Cache Storage, mobile in the app's document folder; both implement AudioStore.

import { verseCount } from './constants.ts';
import { audioUrlFor } from './player.ts';
import type { AudioSource } from './player.ts';

export interface AudioUsage {
  files: number;
  bytes: number;
}

export interface AudioStore {
  /** Whether this verse's recording is saved on the device. */
  has(chapter: number, verse: number): Promise<boolean>;
  /** The URL to play for a saved recording, or null when it is not saved. */
  localUrl(chapter: number, verse: number): Promise<string | null>;
  /** Download and keep a recording. Rejects when the download fails. */
  save(chapter: number, verse: number, url: string): Promise<void>;
  /** Verse numbers of a chapter that are saved. */
  savedVerses(chapter: number): Promise<number[]>;
  removeChapter(chapter: number): Promise<void>;
  clear(): Promise<void>;
  usage(): Promise<AudioUsage>;
}

export interface ChapterDownloadProgress {
  chapter: number;
  done: number;
  total: number;
}

export interface ChapterDownloadResult {
  chapter: number;
  total: number;
  /** Saved now or already saved. */
  saved: number;
  failed: number[];
  cancelled: boolean;
}

/**
 * Save every recording of a chapter, a few at a time. Verses that are already saved are skipped,
 * so an interrupted download resumes where it stopped. A failed verse is reported, not fatal.
 */
export async function downloadChapterAudio(
  chapter: number,
  store: AudioStore,
  source: AudioSource,
  opts: { onProgress?: (p: ChapterDownloadProgress) => void; signal?: { aborted: boolean }; concurrency?: number } = {},
): Promise<ChapterDownloadResult> {
  const total = verseCount(chapter);
  const queue = Array.from({ length: total }, (_, i) => i + 1);
  const failed: number[] = [];
  let done = 0;
  let saved = 0;
  const report = () => opts.onProgress?.({ chapter, done, total });

  async function worker(): Promise<void> {
    for (;;) {
      if (opts.signal?.aborted) return;
      const verse = queue.shift();
      if (verse === undefined) return;
      const url = audioUrlFor(chapter, verse, source);
      try {
        if (!url) throw new Error('invalid verse');
        if (!(await store.has(chapter, verse))) await store.save(chapter, verse, url);
        saved++;
      } catch {
        failed.push(verse);
      }
      done++;
      report();
    }
  }

  report();
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 3) }, worker));
  return { chapter, total, saved, failed: failed.sort((a, b) => a - b), cancelled: !!opts.signal?.aborted && done < total };
}
