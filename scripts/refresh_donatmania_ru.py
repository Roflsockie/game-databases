#!/usr/bin/env python3
"""Refresh Russian character data from donatmania.com (Russian client text).

Source: https://donatmania.com/wiki/silver-palace/characters/<slug>, version 1.0,
updated 2026-12-15. The site states that its character names and skill text come
from the official Russian client. Checked 2026-12-20. Standard library only.

The script keeps dump-verified fields (id, battle_positions_en, teams, icons,
priority notes) and only writes Russian text plus the source fields.
"""

import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from add_donatmania_characters import (  # noqa: E402
    PAGE_URL,
    fetch_text,
    parse_page,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "silver-palace", "characters.json")
JS_PATH = os.path.join(ROOT, "site", "data", "silver-palace.js")

SOURCE = "donatmania.com (текст русского клиента, версия игры 1.0)"
CHECKED_AT = "2026-12-20"

SLUGS = {
    1001: "munin",
    1002: "hugin",
    1003: "firtho",
    1004: "alf",
    1005: "grimm",
    1006: "lorin",
    1007: "argos",
    1008: "bentham",
    1009: "captain-kaboom",
    1016: "gucia",
    1501: "cinderella",
    1502: "gratia",
    1503: "rex",
    1504: "red-rose",
    1505: "cynthia-ii",
    2001: "cordelia",
    2002: "morgane",
    2003: "susan",
    2004: "tinsley",
    2005: "feys",
    2006: "skink",
}

LATIN = re.compile(r"[A-Za-z]")


def has_latin(text):
    return bool(LATIN.search(text or ""))


def merge_skills(record, parsed, warnings):
    """Keep the Russian description when the client text only adds an English
    skill name; otherwise take the client text."""
    old = {s.get("name_en"): s for s in record.get("skills_ru") or []}
    merged = []
    for skill in parsed["skills_ru"]:
        name = skill["name_en"]
        current = old.get(name)
        new_desc = skill["description_ru"]
        entry = {"name_en": name}
        if skill["kind_ru"]:
            entry["kind_ru"] = skill["kind_ru"]
        if current and current.get("description_ru"):
            if current["description_ru"].strip() == new_desc.strip():
                entry["description_ru"] = current["description_ru"]
            elif has_latin(new_desc):
                # The Russian client keeps this skill name in English.
                entry["description_ru"] = current["description_ru"]
                warnings.append(
                    "id %s: %r keeps an English skill name in the client text, "
                    "Russian description kept" % (record.get("id"), name)
                )
            else:
                entry["description_ru"] = new_desc
                warnings.append(
                    "id %s: %r description updated from the client"
                    % (record.get("id"), name)
                )
        else:
            if has_latin(new_desc):
                warnings.append(
                    "id %s: %r has Latin text in the client description, skipped"
                    % (record.get("id"), name)
                )
                continue
            entry["description_ru"] = new_desc
        merged.append(entry)
    return merged


def main():
    with open(DATA_PATH, "r", encoding="utf-8") as fh:
        records = json.load(fh)
    if not isinstance(records, list):
        raise SystemExit("characters.json is not a JSON array")

    warnings = []
    missing = [cid for cid in SLUGS if cid not in {r.get("id") for r in records}]
    if missing:
        warnings.append("no record for ids %s" % missing)

    styles = {}
    for record in records:
        cid = record.get("id")
        slug = SLUGS.get(cid)
        if slug is None:
            warnings.append("id %s: no donatmania slug" % cid)
            continue
        page = fetch_text(PAGE_URL % slug)
        parsed = parse_page(page)
        url = PAGE_URL % slug

        for field in ("name_ru", "element_ru", "identity_ru"):
            value = parsed[field]
            if not value:
                warnings.append("id %s: empty %s on the page" % (cid, field))
            elif record.get(field) and record[field] != value:
                warnings.append(
                    "id %s: %s %r on the page, kept %r"
                    % (cid, field, value, record[field])
                )
            elif not record.get(field):
                record[field] = value
        if record.get("name_ru_with_title") in (None, ""):
            record["name_ru_with_title"] = parsed["name_ru"]

        if parsed["rarity"] and record.get("rarity") != parsed["rarity"]:
            warnings.append(
                "id %s: rarity %r on the page, kept %r"
                % (cid, parsed["rarity"], record.get("rarity"))
            )

        if not parsed["battle_style_ru"]:
            warnings.append("id %s: empty battle style on the page" % cid)
        else:
            record["battle_style_ru"] = parsed["battle_style_ru"]
            styles[cid] = parsed["battle_style_ru"]

        if len(parsed["skills_ru"]) != 5:
            warnings.append(
                "id %s: parsed %d skills" % (cid, len(parsed["skills_ru"]))
            )
        skills = merge_skills(record, parsed, warnings)
        if len(skills) != len(parsed["skills_ru"]):
            warnings.append(
                "id %s: kept %d of %d skills"
                % (cid, len(skills), len(parsed["skills_ru"]))
            )
        record["skills_ru"] = skills
        record["source"] = SOURCE
        record["source_url"] = url
        record["checked_at"] = CHECKED_AT

    records.sort(key=lambda r: r.get("id"))
    text = json.dumps(records, ensure_ascii=False, indent=2) + "\n"
    with open(DATA_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    js_text = "window.SILVER_PALACE_CHARACTERS = " + text.rstrip("\n") + ";\n"
    with open(JS_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js_text)

    for warning in warnings:
        print("WARNING: %s" % warning)
    print("characters: %d" % len(records))
    print("with Russian name: %d" % sum(1 for r in records if r.get("name_ru")))
    print("with battle style: %d" % sum(1 for r in records if r.get("battle_style_ru")))
    print(
        "Russian skills: %d"
        % sum(len(r.get("skills_ru") or []) for r in records)
    )
    print("distinct styles: %d" % len(set(styles.values())))
    print("output: %s" % os.path.relpath(DATA_PATH, ROOT))
    print("js: %s" % os.path.relpath(JS_PATH, ROOT))


if __name__ == "__main__":
    sys.exit(main())
