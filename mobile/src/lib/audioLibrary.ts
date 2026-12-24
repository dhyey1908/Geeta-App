import { Directory, File, Paths } from 'expo-file-system';
import { resolveAudioSource } from '@shared/player.ts';
import type { AudioStore, AudioUsage } from '@shared/audioCache.ts';

/**
 * Where the chanting recordings are streamed from. Set EXPO_PUBLIC_AUDIO_BASE_URL to the host of the library
 * built by scripts/audio/build_audio.py (files laid out as 02/047.mp3); without it the public default is used.
 */
export const AUDIO_SOURCE = resolveAudioSource(process.env.EXPO_PUBLIC_AUDIO_BASE_URL);

const FILE_RE = /^(\d+)_(\d+)\.mp3$/u;
const MIN_AUDIO_BYTES = 2048; // anything smaller is an error page, not a recording

function dir(): Directory {
  const d = new Directory(Paths.document, 'audio');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

const fileFor = (chapter: number, verse: number) => new File(dir(), `${chapter}_${verse}.mp3`);

function saved(): Array<{ chapter: number; verse: number; file: File }> {
  const out: Array<{ chapter: number; verse: number; file: File }> = [];
  for (const entry of dir().list()) {
    if (!(entry instanceof File)) continue;
    const m = FILE_RE.exec(entry.name);
    if (m) out.push({ chapter: Number(m[1]), verse: Number(m[2]), file: entry });
  }
  return out;
}

/** How many recordings are saved for each chapter (index 0 = chapter 1), from one pass over the folder. */
export function savedChapterCounts(chapterCount: number): number[] {
  const counts = Array.from({ length: chapterCount }, () => 0);
  for (const s of saved()) if (s.chapter >= 1 && s.chapter <= chapterCount) counts[s.chapter - 1]++;
  return counts;
}

/** Recordings kept in the app's document folder so they play without a connection. */
export const audioStore: AudioStore = {
  async has(chapter, verse) {
    const f = fileFor(chapter, verse);
    return f.exists && (f.size ?? 0) >= MIN_AUDIO_BYTES;
  },

  async localUrl(chapter, verse) {
    const f = fileFor(chapter, verse);
    return f.exists && (f.size ?? 0) >= MIN_AUDIO_BYTES ? f.uri : null;
  },

  async save(chapter, verse, url) {
    const part = new File(dir(), `${chapter}_${verse}.part`);
    const final = fileFor(chapter, verse);
    try {
      if (part.exists) part.delete();
      await File.downloadFileAsync(url, part, { idempotent: true });
      if ((part.size ?? 0) < MIN_AUDIO_BYTES) throw new Error('The download was not a valid recording.');
      if (final.exists) final.delete();
      part.move(final);
    } catch (e) {
      try {
        if (part.exists) part.delete();
      } catch {
        /* nothing left to clean */
      }
      throw e instanceof Error ? e : new Error('The download failed.');
    }
  },

  async savedVerses(chapter) {
    return saved()
      .filter((s) => s.chapter === chapter)
      .map((s) => s.verse)
      .sort((a, b) => a - b);
  },

  async removeChapter(chapter) {
    for (const s of saved()) if (s.chapter === chapter) s.file.delete();
  },

  async clear() {
    for (const s of saved()) s.file.delete();
  },

  async usage(): Promise<AudioUsage> {
    const all = saved();
    return { files: all.length, bytes: all.reduce((sum, s) => sum + (s.file.size ?? 0), 0) };
  },
};
