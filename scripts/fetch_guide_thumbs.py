#!/usr/bin/env python3
"""Download YouTube thumbnails for guides into site/assets/guides/.

Reads data/silver-palace/guides.json, takes the video id from each
guide's source URL (youtu.be/<id> or youtube.com/watch?v=<id>) and
saves https://i.ytimg.com/vi/<id>/hqdefault.jpg as <guide-id>.jpg.
Existing files are skipped unless --force is given.
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GUIDES = ROOT / "data" / "silver-palace" / "guides.json"
OUT_DIR = ROOT / "site" / "assets" / "guides"

USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)

VIDEO_ID = re.compile(
    r"(?:youtu\.be/|youtube\.com/(?:watch\?v=|shorts/|embed/|live/))"
    r"([A-Za-z0-9_-]{6,20})"
)
SAFE_ID = re.compile(r"^[A-Za-z0-9_-]+$")


def video_id(url):
    if not isinstance(url, str):
        return None
    match = VIDEO_ID.search(url)
    return match.group(1) if match else None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true",
                        help="re-download thumbnails that already exist")
    args = parser.parse_args()

    if not GUIDES.exists():
        print("ERROR: %s not found" % GUIDES)
        return 1

    with GUIDES.open(encoding="utf-8") as f:
        guides = json.load(f)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    errors = 0
    for guide_id, guide in guides.items():
        if not isinstance(guide, dict):
            continue
        source = guide.get("source") or {}
        vid = video_id(source.get("url"))
        if not vid:
            print("skip %s: no YouTube video in source URL" % guide_id)
            continue
        if not SAFE_ID.match(guide_id):
            print("ERROR: unsafe guide id %r" % guide_id)
            errors += 1
            continue
        dest = OUT_DIR / (guide_id + ".jpg")
        if dest.exists() and dest.stat().st_size > 0 and not args.force:
            print("exists %s" % dest.relative_to(ROOT))
            continue
        url = "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid
        result = subprocess.run(
            ["curl", "-fsSL", "-A", USER_AGENT, "-o", str(dest), url]
        )
        if result.returncode != 0:
            print("ERROR: curl failed for %s (%s)" % (guide_id, url))
            errors += 1
            continue
        if not dest.exists() or dest.stat().st_size == 0:
            print("ERROR: empty thumbnail for %s" % guide_id)
            errors += 1
            continue
        print("saved %s (%s)" % (dest.relative_to(ROOT), url))

    if errors:
        print("ERROR: %d thumbnail(s) failed" % errors)
        return 1
    print("OK: guide thumbnails are in %s" % OUT_DIR.relative_to(ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
