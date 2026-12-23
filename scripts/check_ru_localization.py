#!/usr/bin/env python3
"""Check that visible site text has no untranslated Latin words.

Reads the Silver Palace data files and reports every visible string that
contains Latin letters, except proper source names and technical fields.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "silver-palace"
FILES = [
    "characters.json",
    "teams.json",
    "reference.json",
    "combat.json",
    "builds.json",
    "guides.json",
    "hero-guides.json",
]

SKIP_KEYS = {
    "name_en",
    "code_name",
    "id",
    "icon",
    "portrait",
    "source",
    "sources",
    "style_source",
}

ALLOWED_WORDS = {
    "ItsSenpai",
    "MoreCanna",
    "Kaiden",
    "Kaiden.gg",
    "DonatMania",
    "donatmania",
    "GachaFans",
    "esports",
    "redrose",
    "showgamer",
    "GPL",
    "Silver",
    "Palace",
    "wiki",
    "com",
    "ru",
    "www",
    "https",
    "http",
    "I",
    "II",
    "III",
    "IV",
    "V",
    "F2P",
    "Stun",
    "Gauge",
    "Stunned",
    "Execution",
    "Break",
    "Suppressor",
    "Vulnerability",
    "Exploit",
    "Buildup",
    "Bonus",
    "Weakened",
    "Silverdrip",
    "DMG",
    # Gambit guide UI/source terms (pre-existing guide text)
    "A", "J", "Q", "K", "Esc", "F", "Play", "Reroll", "Unstuck",
    "Table", "Service", "Double", "Strength", "Lager", "Twin", "Crown",
    "Acquaintances", "Synergy", "Wax", "Seals", "Moonlight", "Fervour",
    "Verdant", "Growth", "Icy", "Veins", "AllThingsHow", "Scarlet",
    "Gambit", "Card", "Game", "Guide", "Strategy", "Winning", "and",
    "MAE", "allthings.how", "www.icy-veins.com", "scarlet-gambit",
    "silver-palace", "silver-palace-scarlet-gambit-guide-and-winning-strategy",
}

LATIN_WORD = re.compile(r"[A-Za-z][A-Za-z0-9'’.-]*")


def visible(path, value):
    """Yield (field path, string) for strings the user can see."""
    if isinstance(value, dict):
        for key, item in value.items():
            if key in SKIP_KEYS or key.endswith("_source") or key.endswith("_en"):
                continue
            if isinstance(item, str):
                if key.endswith("_ru") or key in ("best", "epiphany", "gear", "title_ru", "style_ru"):
                    yield path + "." + key, item
            else:
                for hit in visible(path + "." + key, item):
                    yield hit
    elif isinstance(value, list):
        for i, item in enumerate(value):
            for hit in visible(path + "[" + str(i) + "]", item):
                yield hit
    elif isinstance(value, str):
        yield path, value


def bad_words(text):
    out = []
    for word in LATIN_WORD.findall(text):
        clean = word.strip("'’.-")
        if not clean:
            continue
        if clean in ALLOWED_WORDS:
            continue
        out.append(clean)
    return out


def main():
    errors = []
    count = 0
    for name in FILES:
        path = DATA / name
        if not path.exists():
            continue
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
        for field, text in visible(name, data):
            count += 1
            words = bad_words(text)
            if words:
                errors.append((field, words))

    if errors:
        print("ERROR: %d visible strings contain Latin text" % len(errors))
        for field, words in errors:
            print("  %s: %s" % (field, ", ".join(words)))
        return 1
    print("OK: %d visible strings are Russian" % count)
    return 0


if __name__ == "__main__":
    sys.exit(main())
