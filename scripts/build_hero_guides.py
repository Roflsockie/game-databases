#!/usr/bin/env python3
"""Build site/data/hero-guides.js from data/silver-palace/hero-guides.json.

Checks:
- every hero guide matches one character in data/silver-palace/characters.json
  (by name_en, then name_ru);
- no hero guide is duplicated for one character;
- prints heroes from characters.json that have no hero guide yet.
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "silver-palace" / "hero-guides.json"
CHARACTERS = ROOT / "data" / "silver-palace" / "characters.json"
SITE = ROOT / "site" / "data" / "hero-guides.js"


def load(path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def character_key(character):
    return (character.get("name_ru") or character.get("name_en") or "").strip().casefold()

def hero_key(hero):
    return (hero.get("name_ru") or hero.get("name_en") or "").strip().casefold()


def main():
    if not DATA.exists():
        print("ERROR: %s not found" % DATA)
        return 1
    if not CHARACTERS.exists():
        print("ERROR: %s not found" % CHARACTERS)
        return 1

    data = load(DATA)
    characters = load(CHARACTERS)
    if not isinstance(characters, list):
        print("ERROR: characters.json must contain a list")
        return 1

    by_name = {}
    for character in characters:
        by_name.setdefault(character_key(character), []).append(character)

    heroes = data.get("characters", [])
    if not isinstance(heroes, list):
        print("ERROR: characters must be a list")
        return 1

    used_ids = set()
    used_slugs = set()
    errors = []
    assets_dir = ROOT / "site" / "assets" / "hero-guides"
    for index, hero in enumerate(heroes, start=1):
        if not isinstance(hero, dict):
            errors.append("hero #%d is not an object" % index)
            continue
        slug = hero.get("slug")
        if not isinstance(slug, str) or not slug.strip():
            errors.append("hero %s has no slug" % (hero.get("name_ru") or hero.get("name_en") or ("#" + str(index))))
            continue
        slug = slug.strip()
        if slug in used_slugs:
            errors.append("slug %s is used twice" % slug)
        used_slugs.add(slug)
        matches = by_name.get(hero_key(hero), [])
        # Fall back to name_en when the Russian name is missing or unmatched.
        if not matches and hero.get("name_en"):
            matches = [c for c in characters if (c.get("name_en") or "").strip().casefold() == hero["name_en"].strip().casefold()]
        if len(matches) != 1:
            label = hero.get("name_ru") or hero.get("name_en") or ("#" + str(index))
            if not matches:
                errors.append("hero %s is not found in characters.json" % label)
            else:
                errors.append("hero %s matches %d characters" % (label, len(matches)))
            continue
        character = matches[0]
        if character["id"] in used_ids:
            errors.append("hero %s duplicates character %s" % (hero.get("name_ru"), character["id"]))
        used_ids.add(character["id"])

        catalysts = hero.get("catalysts_ru")
        if not isinstance(catalysts, list):
            catalysts = []

        insignia_slug = hero.get("insignia_slug")
        if not isinstance(insignia_slug, str) or not insignia_slug.strip():
            errors.append("hero %s has no insignia_slug" % (hero.get("name_ru") or slug))
        else:
            insignia_slug = insignia_slug.strip()
        insignia_bonus = hero.get("insignia_bonus_ru")
        if not isinstance(insignia_bonus, str) or not insignia_bonus.strip():
            errors.append("hero %s has no insignia_bonus_ru" % (hero.get("name_ru") or slug))

        required_assets = ["%s-motif.webp" % slug]
        required_assets.append("%s-epiphany.webp" % slug)
        required_assets += ["%s-cat%d.webp" % (slug, n) for n in range(1, len(catalysts) + 1)]
        for asset_name in required_assets:
            if not (assets_dir / asset_name).is_file():
                errors.append("hero %s is missing asset %s" % (hero.get("name_ru") or slug, asset_name))

        if isinstance(insignia_slug, str) and insignia_slug.strip():
            set_icon = assets_dir / ("set-%s.webp" % insignia_slug)
            if not set_icon.is_file():
                errors.append("hero %s is missing set icon %s" % (hero.get("name_ru") or slug, set_icon.name))
            for n in range(1, 5):
                piece = assets_dir / "pieces" / ("%s-%d.webp" % (insignia_slug, n))
                if not piece.is_file():
                    errors.append("hero %s is missing piece %s" % (hero.get("name_ru") or slug, piece.name))

    if errors:
        for error in errors:
            print("ERROR: " + error)
        return 1

    covered = {c["id"] for c in characters if character_key(c) in {hero_key(h) for h in heroes}}
    # name_ru fallback for covered ids
    covered_ids = set()
    for hero in heroes:
        matches = by_name.get(hero_key(hero), [])
        if not matches and hero.get("name_en"):
            matches = [c for c in characters if (c.get("name_en") or "").strip().casefold() == hero["name_en"].strip().casefold()]
        if matches:
            covered_ids.add(matches[0]["id"])

    missing = [c for c in characters if c["id"] not in covered_ids]
    if missing:
        print("Heroes without a hero guide yet:")
        for character in missing:
            print("  - %s (%s)" % (character.get("name_ru"), character.get("name_en")))
    else:
        print("All characters have a hero guide.")

    SITE.parent.mkdir(parents=True, exist_ok=True)
    SITE.write_text(
        "window.SILVER_PALACE_HERO_GUIDES = "
        + json.dumps(data, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print("Validated %d hero guides." % len(heroes))
    print("Wrote %s" % SITE)
    return 0


if __name__ == "__main__":
    sys.exit(main())
PY