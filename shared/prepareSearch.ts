// Verse search needs every verse on the device. Instead of asking the user to download first, the app
// fetches the verses quietly in the background once it is online (about 16 MB for all 700).

import { TOTAL_VERSES } from './constants.ts';
import type { DownloadManager } from './content.ts';

/** Starts the full download when verses are missing and the connection allows it. Returns true if it ran. */
export async function prepareSearch(downloads: DownloadManager, canDownload: () => boolean | Promise<boolean>): Promise<boolean> {
  await downloads.refresh();
  const have = Object.values(downloads.getState().available).reduce((a, b) => a + b, 0);
  if (have >= TOTAL_VERSES) return false;
  if (!(await canDownload())) return false;
  await downloads.downloadAll();
  return true;
}
