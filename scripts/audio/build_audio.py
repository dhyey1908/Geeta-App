#!/usr/bin/env python
"""Build the per-shloka MP3 library from the JDhruv14/Bhagavad-Gita_Audio Parquet dataset.

  python scripts/audio/build_audio.py --out audio-out            # all 15 shards
  python scripts/audio/build_audio.py --out audio-out --shards 0 # just shard 0

For every row it
  1. reads the WAV bytes from the Parquet shard (one shard on disk at a time),
  2. converts them to mono MP3 at ~80 kbps with ffmpeg,
  3. writes  <out>/<CC>/<VVV>.mp3   (e.g. 02/047.mp3),
  4. records chapter, verse, path, duration and size in <out>/manifest.json.

Numbering: the app uses Gita Press numbering (700 shlokas; chapter 13 has 34). The dataset, like most
sources, counts Arjuna's opening question of chapter 13 as 13.1, so its chapter 13 has 35. Dataset
id 13_k is therefore app verse 13.(k-1) and 13_1 (the unnumbered question) is set aside in
<out>/_omitted/. Keep SOURCE_VERSE_OFFSET in sync with shared/numbering.ts.

Mapping is strict: the dataset id "2_47" is chapter 2, verse 47, and it must exist in the app's
verse table (shared/constants.ts CHAPTER_VERSE_COUNTS). Ids that do not match, are duplicated or
fall outside the table are reported and NEVER guessed or shifted onto another verse.
The script is resumable: finished MP3s are skipped.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

import pyarrow.parquet as pq

DATASET = "JDhruv14/Bhagavad-Gita_Audio"
SHARD_URL = "https://huggingface.co/datasets/{ds}/resolve/main/data/train-{i:05d}-of-{n:05d}.parquet"
N_SHARDS = 15
BITRATE = "80k"

REPO = Path(__file__).resolve().parents[2]

# Chapter -> number of leading source verses that Gita Press does not number (see shared/numbering.ts).
SOURCE_VERSE_OFFSET = {13: 1}


def verse_counts() -> list[int]:
    """Read CHAPTER_VERSE_COUNTS from shared/constants.ts so the app stays the single source of truth."""
    src = (REPO / "shared" / "constants.ts").read_text(encoding="utf-8")
    m = re.search(r"CHAPTER_VERSE_COUNTS[^=]*=\s*\[([^\]]+)\]", src)
    if not m:
        sys.exit("Could not read CHAPTER_VERSE_COUNTS from shared/constants.ts")
    return [int(x) for x in re.findall(r"\d+", m.group(1))]


def ffmpeg_exe() -> str:
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        return "ffmpeg"


def parse_id(raw: str) -> tuple[int, int] | None:
    m = re.fullmatch(r"\s*(\d{1,2})[_.](\d{1,3})\s*", raw or "")
    return (int(m.group(1)), int(m.group(2))) if m else None


def to_mp3(ff: str, wav: bytes, dest: Path) -> float:
    """Convert WAV bytes to MP3 and return the duration in seconds."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False, dir=dest.parent) as t:
        t.write(wav)
        tmp = Path(t.name)
    part = dest.with_suffix(".part.mp3")
    try:
        r = subprocess.run(
            [ff, "-y", "-v", "error", "-i", str(tmp), "-vn", "-ac", "1", "-ar", "44100",
             "-codec:a", "libmp3lame", "-b:a", BITRATE, "-f", "mp3", str(part)],
            capture_output=True, text=True,
        )
        if r.returncode != 0 or not part.exists():
            raise RuntimeError(r.stderr.strip() or "ffmpeg failed")
        os.replace(part, dest)
    finally:
        tmp.unlink(missing_ok=True)
        part.unlink(missing_ok=True)
    return duration(ff, dest)


def save_omitted(out: Path, raw: str, audio: dict | None) -> None:
    """Keep the original WAV of a source verse that has no Gita Press number, outside the hosted tree."""
    if audio and audio.get("bytes"):
        d = out / "_omitted"
        d.mkdir(exist_ok=True)
        (d / f"{raw.strip()}.wav").write_bytes(audio["bytes"])


def duration(ff: str, mp3: Path) -> float:
    r = subprocess.run([ff, "-i", str(mp3), "-f", "null", "-"], capture_output=True, text=True)
    # ffmpeg prints the decoded time on the final progress line: "time=00:00:31.42"
    times = re.findall(r"time=(\d+):(\d+):(\d+(?:\.\d+)?)", r.stderr)
    if not times:
        return 0.0
    h, m, s = times[-1]
    return round(int(h) * 3600 + int(m) * 60 + float(s), 2)


def download(shard: int, dest: Path) -> None:
    url = SHARD_URL.format(ds=DATASET, i=shard, n=N_SHARDS)
    print(f"  downloading shard {shard} ...", flush=True)
    urllib.request.urlretrieve(url, dest)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="audio-out", help="output folder (default: audio-out)")
    ap.add_argument("--work", default=None, help="folder for the downloaded Parquet shards")
    ap.add_argument("--shards", type=int, nargs="*", default=list(range(N_SHARDS)))
    ap.add_argument("--keep-shards", action="store_true", help="do not delete a shard after processing")
    args = ap.parse_args()

    out = Path(args.out).resolve()
    work = Path(args.work).resolve() if args.work else out / "_shards"
    out.mkdir(parents=True, exist_ok=True)
    work.mkdir(parents=True, exist_ok=True)

    counts = verse_counts()
    valid = {(c + 1, v) for c, n in enumerate(counts) for v in range(1, n + 1)}
    ff = ffmpeg_exe()

    manifest_path = out / "manifest.json"
    items: dict[str, dict] = {}
    if manifest_path.exists():
        for it in json.loads(manifest_path.read_text(encoding="utf-8"))["items"]:
            items[f"{it['chapter']}.{it['verse']}"] = it

    problems: list[str] = []
    omitted: list[str] = []
    seen_ids: set[tuple[int, int]] = set()

    for shard in args.shards:
        path = work / f"train-{shard:05d}.parquet"
        if not path.exists():
            download(shard, path)
        pf = pq.ParquetFile(path)
        # Windows cannot delete a file that is still open, so release it before cleanup.
        print(f"shard {shard}: {pf.metadata.num_rows} rows", flush=True)
        for g in range(pf.num_row_groups):
            tbl = pf.read_row_group(g, columns=["shloka_id", "audio"])
            ids = tbl.column("shloka_id").to_pylist()
            audio = tbl.column("audio").to_pylist()
            for raw, a in zip(ids, audio):
                ref = parse_id(raw)
                if ref is None:
                    problems.append(f"unparseable id {raw!r}")
                    continue
                chapter0, verse0 = ref
                app_verse = verse0 - SOURCE_VERSE_OFFSET.get(chapter0, 0)
                if app_verse < 1:
                    omitted.append(raw)  # e.g. 13_1, Arjuna's opening question: not a numbered Gita Press verse
                    save_omitted(out, raw, a)
                    continue
                ref = (chapter0, app_verse)
                if ref not in valid:
                    problems.append(f"id {raw!r} is not a verse of the app's table (skipped, not remapped)")
                    continue
                if ref in seen_ids:
                    problems.append(f"duplicate id {raw!r} (kept the first)")
                    continue
                seen_ids.add(ref)
                chapter, verse = ref
                rel = f"{chapter:02d}/{verse:03d}.mp3"
                dest = out / rel
                key = f"{chapter}.{verse}"
                if dest.exists() and key in items and items[key].get("duration"):
                    continue
                if not a or not a.get("bytes"):
                    problems.append(f"{raw!r} has no audio bytes")
                    continue
                try:
                    dur = to_mp3(ff, a["bytes"], dest)
                except Exception as exc:  # keep going, report at the end
                    problems.append(f"{raw!r}: {exc}")
                    continue
                items[key] = {"chapter": chapter, "verse": verse, "path": rel, "duration": dur, "bytes": dest.stat().st_size}
            del tbl, ids, audio
        pf.close()
        manifest_path.write_text(json.dumps(_manifest(items), ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"  done; {len(items)} items so far", flush=True)
        if not args.keep_shards:
            path.unlink(missing_ok=True)

    write_notice(out)
    missing = sorted(valid - {(i["chapter"], i["verse"]) for i in items.values()})
    print(f"\nconverted: {len(items)} of {len(valid)} verses")
    if missing:
        print(f"missing in dataset/output ({len(missing)}): {missing[:20]}{' ...' if len(missing) > 20 else ''}")
    if omitted:
        print(f"set aside (not numbered in Gita Press): {omitted}")
    for p in problems:
        print("PROBLEM:", p)


NOTICE = """Bhagavad Gita chanting audio library
=====================================

Source:   Bhagavad-Gita_Audio dataset by Dhruv Jaradi
          https://huggingface.co/datasets/JDhruv14/Bhagavad-Gita_Audio
License:  Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0),
          as declared by the dataset publisher.
Changes:  the original 44.1 kHz WAV recordings were converted to mono MP3 (about 80 kbps),
          one file per shloka, named <chapter 2 digits>/<verse 3 digits>.mp3.
Numbering: Gita Press (700 shlokas). The dataset's chapter 13 opening question (its verse 1, not numbered
          in Gita Press) is left out, so 13/001.mp3 is dataset verse 13.2, and so on.

The dataset card does not state who recorded the audio or on what terms. Before hosting these
files publicly, confirm that the publisher is entitled to license the recordings.
"""


def write_notice(out: Path) -> None:
    (out / "NOTICE.txt").write_text(NOTICE, encoding="utf-8")


def _manifest(items: dict[str, dict]) -> dict:
    ordered = sorted(items.values(), key=lambda i: (i["chapter"], i["verse"]))
    return {
        "source": f"https://huggingface.co/datasets/{DATASET}",
        "license": "Apache-2.0 (as declared by the dataset uploader)",
        "format": f"mp3 mono 44.1 kHz {BITRATE}bps",
        "numbering": "Gita Press (700 shlokas; chapter 13 has 34)",
        "pathPattern": "{chapter:02}/{verse:03}.mp3",
        "count": len(ordered),
        "items": ordered,
    }


if __name__ == "__main__":
    main()
