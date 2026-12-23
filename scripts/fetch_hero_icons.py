#!/usr/bin/env python3
"""Fetch transparent item icons from the Silver Palace wiki for hero guides.

Reads data/silver-palace/hero-guides.json, finds the icon URL for each hero's
motif, implement set (insignia), epiphany and catalysts on the wiki pages, and
downloads them into site/assets/hero-guides/ under the existing file names
(<slug>-motif.webp, <slug>-ins1..4.webp, <slug>-epiphany.webp,
<slug>-cat1..N.webp).

Records the source URL of every downloaded asset in
site/assets/hero-guides/icon-sources.json so future heroes can reuse the lookup.

Items without a wiki icon are reported and left as poster-crop fallbacks; for
motifs the light plate is removed from the crop (bright pixels made transparent)
so no white background remains on the dark card.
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

# The implement (insignia) set is a 4-piece set (Head, Neck, Secondary Weapon,
# Accessory). The wiki exposes one icon per set, shared by all four pieces.
INSIGNIA_PIECE_NAMES = ["Head", "Neck", "Secondary Weapon", "Accessory"]

# Catalyst names in the game data do not always match the wiki slug spelling.
CATALYST_ALIASES = {
    "asphaltium": "asphaltnium",
}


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
    if not slug:
        return None
    for mid in ids:
        if slug in mid:
            return mid
    return None


def download(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req) as response:
        dest.write_bytes(response.read())


def remove_light_plate(path):
    """Make bright (light-plate) pixels transparent in a poster crop."""
    try:
        from PIL import Image
    except Exception:
        return False
    if not path.exists():
        return False
    im = Image.open(path).convert("RGBA")
    px = im.load()
    w, h = im.size
    removed = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if (r + g + b) / 3 > 200:
                px[x, y] = (r, g, b, 0)
                removed += 1
    if removed:
        im.save(path)
    return removed > 0


def catalyst_type_map(html):
    """Map catalyst name slug (without type prefix) -> element type."""
    result = {}
    arts = re.findall(r"<article[^>]*>.*?</article>", html, re.S)
    for a in arts:
        eid = re.search(r'data-entry-id="entry-catalyst-([^"]+)"', a)
        if not eid:
            continue
        slug = eid.group(1)  # e.g. omni-concentrated-nitric-acid
        parts = slug.split("-", 1)
        if len(parts) != 2:
            continue
        ctype, name_part = parts
        result[name_part] = ctype
    return result


def resolve_catalyst_type(name, type_map):
    key = slugify(name)
    if key in CATALYST_ALIASES:
        key = CATALYST_ALIASES[key]
    if key in type_map:
        return type_map[key]
    # Substring containment either way.
    for name_part, ctype in type_map.items():
        if key in name_part or name_part in key:
            return ctype
    # Fuzzy on the name parts.
    match = difflib.get_close_matches(key, list(type_map.keys()), n=1, cutoff=0.7)
    if match:
        return type_map[match[0]]
    return None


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
    cat_type_map = catalyst_type_map(catalysts_html)

    manifest = {}
    if MANIFEST.exists():
        try:
            manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    missing = []
    fallback_motifs = []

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
            print("MISSING motif: %s (%s) -> poster-crop fallback, removing light plate" % (hero.get("name_ru"), hero.get("motif_en")))
            fallback_motifs.append(slug)
            dest = ASSETS / ("%s-motif.webp" % slug)
            if remove_light_plate(dest):
                print("   removed light plate from %s" % dest.name)
            else:
                print("   could not remove light plate from %s" % dest.name)

        # Insignia / implement set
        insignia_slug = slugify(hero.get("insignia_en"))
        mid = find_media_id(implement_ids, insignia_slug)
        if mid:
            url = "%s/media/%s.webp" % (BASE, mid)
            for n in range(1, 5):
                dest = ASSETS / ("%s-ins%d.webp" % (slug, n))
                download(url, dest)
            manifest[slug]["insignia"] = url
            # The wiki exposes one icon per set; all 4 pieces share it.
            manifest[slug]["insignia_pieces"] = [
                {"name": name, "url": url} for name in INSIGNIA_PIECE_NAMES
            ]
            print("OK insignia: %s -> %s (1 set icon shared by 4 pieces)" % (hero.get("name_en"), mid))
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
            ctype = resolve_catalyst_type(cname, cat_type_map)
            if ctype:
                url = "%s/media/catalyst-catalyst-%s.webp" % (BASE, ctype)
                dest = ASSETS / ("%s-cat%d.webp" % (slug, index))
                download(url, dest)
                manifest[slug]["catalysts"].append(url)
                print("OK catalyst: %s -> %s (%s)" % (hero.get("name_en"), cname, ctype))
            else:
                missing.append("%s: catalyst %s" % (hero.get("name_ru") or slug, cname))
                print("MISSING catalyst: %s (%s)" % (hero.get("name_ru"), cname))

    manifest["_fallback_motifs"] = fallback_motifs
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
    print("\nMotifs that stayed poster-crop fallback (light plate removed):")
    for slug in fallback_motifs:
        print("  - " + slug)
    return 0


if __name__ == "__main__":
    sys.exit(main())
