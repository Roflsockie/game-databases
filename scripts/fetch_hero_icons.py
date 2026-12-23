#!/usr/bin/env python3
"""Fetch transparent item icons from the Silver Palace wiki for hero guides.

Reads data/silver-palace/hero-guides.json, finds the icon URL for each hero's
motif, implement set (insignia), epiphany and catalysts on the wiki pages, and
downloads them into site/assets/hero-guides/ under the existing file names
(<slug>-motif.webp, <slug>-ins1..4.webp, <slug>-epiphany.webp,
<slug>-cat1..N.webp).

Records the source URL of every downloaded asset in
site/assets/hero-guides/icon-sources.json so future heroes can reuse the lookup.

Items without a wiki icon are reported and left untouched (poster-crop fallback).
"""

import difflib
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "silver-palace" / "hero-guides.json"
ASSETS = ROOT / "site" / "assets" / "hero-guides"
MANIFEST = ASSETS / "icon-sources.json"
BASE = "https://www.silverpalace-wiki.wiki"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req) as response:
        return response.read().decode("utf-8")


def slugify(value):
    value = (value or "").lower().strip()
    out = []
    for ch in value:
        out.append(ch if ch.isalnum() else "-")
    value = "".join(out)
    while "--" in value:
        value = value.replace("--", "-")
    return value.strip("-")


def media_ids(html):
    return re.findall(r'data-media-id="([^"]*)"', html)


def find_media_id(ids, slug):
    # Exact containment only; no fuzzy fallback, so unrelated items are not matched.
    for mid in ids:
        if slug and slug in mid:
            return mid
    return None


def download(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req) as response:
        dest.write_bytes(response.read())


def main():
    if not DATA.exists():
        print("ERROR: %s not found" % DATA)
        return 1
    data = json.loads(DATA.read_text(encoding="utf-8"))
    heroes = data.get("characters", [])
    if not isinstance(heroes, list):
        print("ERROR: characters must be a list")
        return 1

    ASSETS.mkdir(parents=True, exist_ok=True)

    implements_html = fetch(BASE + "/items/implements")
    motives_html = fetch(BASE + "/items/motives")
    epiphanies_html = fetch(BASE + "/items/epiphanies")
    catalysts_html = fetch(BASE + "/items/catalysts")

    implement_ids = media_ids(implements_html)
    motive_ids = media_ids(motives_html)
    epiphany_ids = media_ids(epiphanies_html)

    # Catalysts: map a catalyst name to its element prefix using JSON-LD names.
    catalyst_entries = re.findall(r'"name":"([^"]*)"', catalysts_html)
    catalyst_element = {}
    for name in catalyst_entries:
        parts = name.split(" ", 1)
        if len(parts) == 2:
            element, cname = parts
            catalyst_element[cname.strip().lower()] = element.strip().lower()

    manifest = {}
    if MANIFEST.exists():
        try:
            manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    missing = []
    for hero in heroes:
        if not isinstance(hero, dict):
            continue
        slug = (hero.get("slug") or "").strip()
        if not slug:
            print("SKIP: hero without slug: %s" % (hero.get("name_ru") or hero.get("name_en")))
            continue

        manifest.setdefault(slug, {})

        # Motif
        motif_slug = slugify(hero.get("motif_en"))
        mid = find_media_id(motive_ids, motif_slug)
        if mid:
            url = "%s/media/%s.webp" % (BASE, mid)
            dest = ASSETS / ("%s-motif.webp" % slug)
            download(url, dest)
            manifest[slug]["motif"] = url
            print("OK motif: %s -> %s" % (hero.get("name_en"), mid))
        else:
            missing.append("%s: motif %s" % (hero.get("name_ru") or slug, hero.get("motif_en")))
            print("MISSING motif: %s (%s)" % (hero.get("name_ru"), hero.get("motif_en")))

        # Insignia / implement set
        insignia_slug = slugify(hero.get("insignia_en"))
        mid = find_media_id(implement_ids, insignia_slug)
        if mid:
            url = "%s/media/%s.webp" % (BASE, mid)
            for n in range(1, 5):
                dest = ASSETS / ("%s-ins%d.webp" % (slug, n))
                download(url, dest)
            manifest[slug]["insignia"] = url
            print("OK insignia: %s -> %s" % (hero.get("name_en"), mid))
        else:
            missing.append("%s: insignia %s" % (hero.get("name_ru") or slug, hero.get("insignia_en")))
            print("MISSING insignia: %s (%s)" % (hero.get("name_ru"), hero.get("insignia_en")))

        # Epiphany
        epiphany_slug = slugify(hero.get("epiphany_en"))
        mid = find_media_id(epiphany_ids, epiphany_slug)
        if mid:
            url = "%s/media/%s.webp" % (BASE, mid)
            dest = ASSETS / ("%s-epiphany.webp" % slug)
            download(url, dest)
            manifest[slug]["epiphany"] = url
            print("OK epiphany: %s -> %s" % (hero.get("name_en"), mid))
        else:
            missing.append("%s: epiphany %s" % (hero.get("name_ru") or slug, hero.get("epiphany_en")))
            print("MISSING epiphany: %s (%s)" % (hero.get("name_ru"), hero.get("epiphany_en")))

        # Catalysts
        catalysts = hero.get("catalysts_en")
        if not isinstance(catalysts, list):
            catalysts = []
        manifest[slug]["catalysts"] = []
        for index, cname in enumerate(catalysts, start=1):
            key = (cname or "").strip().lower()
            element = catalyst_element.get(key)
            if element is None:
                # Fuzzy match.
                match = difflib.get_close_matches(key, list(catalyst_element.keys()), n=1, cutoff=0.7)
                if match:
                    element = catalyst_element[match[0]]
            if element:
                url = "%s/media/catalyst-catalyst-%s.webp" % (BASE, element)
                dest = ASSETS / ("%s-cat%d.webp" % (slug, index))
                download(url, dest)
                manifest[slug]["catalysts"].append(url)
                print("OK catalyst: %s -> %s (%s)" % (hero.get("name_en"), cname, element))
            else:
                missing.append("%s: catalyst %s" % (hero.get("name_ru") or slug, cname))
                print("MISSING catalyst: %s (%s)" % (hero.get("name_ru"), cname))

    MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("\nWrote %s" % MANIFEST)
    if missing:
        print("\nItems without a wiki icon (kept poster-crop fallback):")
        for item in missing:
            print("  - " + item)
    else:
        print("\nAll items had a wiki icon.")
    return 0


if __name__ == "__main__":
    sys.exit(main())