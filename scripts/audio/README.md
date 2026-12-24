# Chanting audio library

The app plays one Sanskrit chanting recording per shloka. Nothing is bundled in the app: files are streamed
from a host and, if the listener asks, saved on the device for offline use.

## Where the audio comes from

| Setting | Source | Layout |
| --- | --- | --- |
| *(default, nothing set)* | this library, hosted at https://dhyey1908.github.io/gita-saarthi-audio (GitHub repo `dhyey1908/gita-saarthi-audio`, served by GitHub Pages; `AUDIO_LIBRARY_BASE_URL` in `shared/constants.ts`) | `02/047.mp3` |
| `VITE_AUDIO_BASE_URL` (web) / `EXPO_PUBLIC_AUDIO_BASE_URL` (mobile) | your own host, built by this script from the `JDhruv14/Bhagavad-Gita_Audio` dataset | `02/047.mp3` |

The old public `gita/gita` recordings are no longer used. To replace the hosted recordings, upload the new files and bump
`AUDIO_LIBRARY_ID` in `shared/audioMigration.ts`: every device then drops its saved copies of the old recordings once.

## Build the library

```powershell
pip install pyarrow imageio-ffmpeg
python scripts/audio/build_audio.py --out audio-out            # all 15 Parquet shards (~3.6 GB download, one at a time)
python scripts/audio/build_audio.py --out audio-out --shards 0 # a single shard to try it
```

Output (`audio-out/`, ignored by git, about 90 MB):

```
audio-out/01/001.mp3 … audio-out/18/078.mp3   mono MP3, ~80 kbps
audio-out/manifest.json                        chapter, verse, path, duration, bytes for every file
audio-out/NOTICE.txt                           source and licence notice (publish it with the files)
```

The script is resumable and checks every dataset id (`2_47`) against the app's verse table
(`CHAPTER_VERSE_COUNTS` in `shared/constants.ts`). An id that is not a real verse, a duplicate, or a file
that fails to convert is reported and skipped; it is never moved onto a different verse.
**Numbering.** The app follows Gita Press (700 shlokas, chapter 13 has 34). The dataset counts Arjuna's
opening question of chapter 13 as 13.1 (701 shlokas), so the script maps dataset `13_k` to app verse
`13.(k-1)` and sets `13_1` aside in `audio-out/_omitted/` (do not host that folder). The hosted files are
therefore already in app numbering. The public gita/gita fallback is in the source numbering; the app
translates that itself (`shared/numbering.ts`).

## Host it

Upload `audio-out/` to any static host that sends `Access-Control-Allow-Origin` (the web app downloads files
for offline use with `fetch`) and supports range requests (seeking): Cloudflare R2, S3 + CloudFront, GitHub Pages, Netlify…

```
# web/.env.production
VITE_AUDIO_BASE_URL=https://audio.example.com/geeta

# mobile (EAS secret or .env)
EXPO_PUBLIC_AUDIO_BASE_URL=https://audio.example.com/geeta
```

## Licence caveat

The dataset card says Apache 2.0 but does not say who recorded the audio or whether they allowed
redistribution. Apache 2.0 only covers what the publisher is entitled to license. Confirm that before
hosting the files publicly (for example by asking the dataset publisher).
