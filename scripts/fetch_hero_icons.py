#!/usr/bin/env python3
"""Fetch transparent item icons from the Silver Palace wiki for hero guides.

Reads data/silver-palace/hero-guides.json and manages icons in
site/assets/hero-guides/ under the existing file names
(<slug>-motif.webp, <slug>-ins1..4.webp, <slug>-epiphany.webp,
<slug>-cat1..N.webp).

Source priority:
- Motif: wiki motive icon; if absent, keep the poster crop and remove its light
  plate (bright pixels made transparent).
- Insignia (4 pieces): poster crops (ins1..4) are the source of truth and are
  never overwritten. The wiki set emblem URL is recorded as the set icon. If a
  poster crop is missing, fall back to the wiki set icon for all 4 slots.
- Catalysts (cat1..N): poster crops are the source of truth. If missing, fall
  back to the per-type wiki catalyst icon (resolved by catalyst name).
- Epiphany: wiki epiphany icon.

Records sources in site/assets/hero-guides/icon-sources.json.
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

INSIGNIA_PIECE_NAMES = ["Head", "Neck", "Secondary Weapon", "Accessory"]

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


def piece_slug(name):
    # silverpalace.gg uses /img/imp/piece-<slug>.webp
    value = (name or "").lower().replace("'", "")
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value


def remove_light_plate(path):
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


def flood_fill_border(path, threshold=200, tolerance=24):
    """Remove only light areas connected to the image border.

    Flood-fills from every border pixel whose brightness exceeds `threshold`,
    spreading into neighbours within `tolerance` (per-channel). Interior pixels
    (item silhouette) are never touched, even if bright.
    """
    try:
        from PIL import Image
    except Exception:
        return False
    if not path.exists():
        return False
    im = Image.open(path).convert("RGBA")
    px = im.load()
    w, h = im.size
    from collections import deque
    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if (r + g + b) / 3 > threshold:
                q.append((x, y))
                visited[y][x] = True
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, a = px[x, y]
            if (r + g + b) / 3 > threshold and not visited[y][x]:
                q.append((x, y))
                visited[y][x] = True
    removed = 0
    while q:
        x, y = q.popleft()
        r, g, b, a = px[x, y]
        px[x, y] = (r, g, b, 0)
        removed += 1
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                nr, ng, nb, na = px[nx, ny]
                if (nr + ng + nb) / 3 > threshold and abs(nr - r) <= tolerance and abs(ng - g) <= tolerance and abs(nb - b) <= tolerance:
                    visited[ny][nx] = True
                    q.append((nx, ny))
    if removed:
        im.save(path)
    return removed > 0


def catalyst_type_map(html):
    result = {}
    arts = re.findall(r"<article[^>]*>.*?</article>", html, re.S)
    for a in arts:
        eid = re.search(r'data-entry-id="entry-catalyst-([^"]+)"', a)
        if not eid:
            continue
        slug = eid.group(1)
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
    for name_part, ctype in type_map.items():
        if key in name_part or name_part in key:
            return ctype
    match = difflib.get_close_matches(key, list(type_map.keys()), n=1, cutoff=0.7)
    if match:
        return type_map[match[0]]
    return None


def poster_crop_exists(slug, kind, index=None):
    if index is None:
        return (ASSETS / ("%s-%s.webp" % (slug, kind))).exists()
    return (ASSETS / ("%s-%s%d.webp" % (slug, kind, index))).exists()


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
        elif hero.get("motif_fallback_url"):
            url = hero.get("motif_fallback_url")
            dest = ASSETS / ("%s-motif.webp" % slug)
            download(url, dest)
            manifest[slug]["motif"] = url
            print("OK motif: %s -> %s (fallback url)" % (hero.get("name_en"), url))
        else:
            missing.append("%s: motif %s" % (hero.get("name_ru") or slug, hero.get("motif_en")))
            print("MISSING motif: %s (%s) -> poster-crop fallback, removing light plate" % (hero.get("name_ru"), hero.get("motif_en")))
            fallback_motifs.append(slug)
            dest = ASSETS / ("%s-motif.webp" % slug)
            if remove_light_plate(dest):
                print("   removed light plate from %s" % dest.name)
            else:
                print("   could not remove light plate from %s" % dest.name)

        # Insignia / implement set emblem (wiki URL recorded as set icon)
        insignia_slug = slugify(hero.get("insignia_en"))
        mid = find_media_id(implement_ids, insignia_slug)
        set_url = None
        if mid:
            set_url = "%s/media/%s.webp" % (BASE, mid)
            manifest[slug]["insignia"] = set_url
            print("OK insignia set emblem: %s -> %s" % (hero.get("name_en"), mid))
        else:
            missing.append("%s: insignia %s" % (hero.get("name_ru") or slug, hero.get("insignia_en")))
            print("MISSING insignia: %s (%s)" % (hero.get("name_ru"), hero.get("insignia_en")))

        # Insignia pieces: poster crops are the source of truth.
        pieces_present = all(poster_crop_exists(slug, "ins", n) for n in range(1, 5))
        if pieces_present:
            for n in range(1, 5):
                dest = ASSETS / ("%s-ins%d.webp" % (slug, n))
                flood_fill_border(dest)
            manifest[slug]["insignia_pieces"] = "poster crop"
            print("   insignia pieces: poster crop (4 distinct)")
        else:
            piece_names = hero.get("insignia_pieces_en")
            if isinstance(piece_names, list) and len(piece_names) >= 4:
                # Distinct piece icons from silverpalace.gg (RGBA webp).
                ok = True
                for n in range(1, 5):
                    name = piece_names[n - 1]
                    url = "https://silverpalace.gg/img/imp/piece-%s.webp" % piece_slug(name)
                    dest = ASSETS / ("%s-ins%d.webp" % (slug, n))
                    try:
                        download(url, dest)
                    except Exception as e:
                        ok = False
                        print("   ERROR downloading %s: %s" % (url, e))
                if ok:
                    manifest[slug]["insignia_pieces"] = "silverpalace.gg piece icons (4 distinct)"
                    manifest[slug]["insignia_piece_sources"] = [
                        "https://silverpalace.gg/img/imp/piece-%s.webp" % piece_slug(piece_names[n - 1])
                        for n in range(1, 5)
                    ]
                    print("   insignia pieces: silverpalace.gg (4 distinct)")
                else:
                    manifest[slug]["insignia_pieces"] = "missing"
                    missing.append("%s: insignia pieces (download failed)" % (hero.get("name_ru") or slug))
            elif set_url:
                # Fallback: wiki set emblem for all 4 slots.
                for n in range(1, 5):
                    dest = ASSETS / ("%s-ins%d.webp" % (slug, n))
                    download(set_url, dest)
                manifest[slug]["insignia_pieces"] = "wiki set icon (fallback)"
                print("   insignia pieces: wiki set icon fallback")
            else:
                manifest[slug]["insignia_pieces"] = "missing"
                missing.append("%s: insignia pieces (no poster crop, no wiki icon)" % (hero.get("name_ru") or slug))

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

        # Catalysts: poster crops are the source of truth.
        catalysts = hero.get("catalysts_en")
        if not isinstance(catalysts, list):
            catalysts = []
        cat_count = len(catalysts)
        manifest[slug]["catalysts"] = []
        for index, cname in enumerate(catalysts, start=1):
            dest = ASSETS / ("%s-cat%d.webp" % (slug, index))
            if dest.exists():
                flood_fill_border(dest)
                manifest[slug]["catalysts"].append("poster crop")
                print("OK catalyst: %s -> %s (poster crop)" % (hero.get("name_en"), cname))
            else:
                ctype = resolve_catalyst_type(cname, cat_type_map)
                if ctype:
                    url = "%s/media/catalyst-catalyst-%s.webp" % (BASE, ctype)
                    download(url, dest)
                    manifest[slug]["catalysts"].append(url)
                    print("OK catalyst: %s -> %s (%s, wiki fallback)" % (hero.get("name_en"), cname, ctype))
                else:
                    manifest[slug]["catalysts"].append("missing")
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