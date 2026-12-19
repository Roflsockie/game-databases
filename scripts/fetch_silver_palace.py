#!/usr/bin/env python3
"""Download Silver Palace characters from Red Rose Files and build compact JSON.

Only files.redrose.wiki is used. Standard library only.
"""

import json
import os
import sys
import urllib.request

BASE_URL = "https://files.redrose.wiki/p/grouped/characters"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "data", "silver-palace", "characters.json")
JS_PATH = os.path.join(ROOT, "site", "data", "silver-palace.js")
TIMEOUT = 60

# Russian dictionary from docs/TRANSLATIONS.md. Do not guess missing values.
CHARACTERS_RU = {
    1001: "Мунин",
    1002: "Хугин",
    1003: "Фирто",
    1004: "Альф",
    1005: "Гримм",
    1006: "Лорин",
    1007: "Аргос",
    1008: "Бентам",
    1009: "Капитан Бабах",
    1016: "Гуча",
    1501: "Золушка",
    1502: "Грация",
    1503: "Рекс",
    1504: "Алая Роза",
    1505: "Синтия II",
}

NAME_RU_WITH_TITLE = {
    1001: "Мунин",
    1002: "Хугин",
    1501: "Золушка",
}

ELEMENTS_RU = {
    "Glacies": "Гляцио",
    "Ignis": "Игнис",
    "Fulmen": "Фульмен",
    "Gravitas": "Гравитас",
    "Radiatio": "Радиацио",
    "Alba": "Альба",
    "Ferrugo": "Ферруго",
}

IDENTITIES_RU = {
    "Hero": "Герой",
    "Guardian": "Страж",
    "Outlaw": "Отступник",
    "Saviour": "Спаситель",
    "Witness": "Свидетель",
    "Victim": "Жертва",
}


def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "game-databases-fetch/1.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def get_en(value):
    """Return value['en'] if value is a dict with 'en', else value if it is a string."""
    if isinstance(value, dict):
        return value.get("en")
    if isinstance(value, str):
        return value
    return None


def reduce_skill(item):
    """Reduce one skill to its English name and description."""
    if isinstance(item, dict):
        name = item.get("name")
        desc = item.get("description")
        out = {}
        name_en = get_en(name)
        desc_en = get_en(desc)
        if name_en is not None:
            out["name_en"] = name_en
        if desc_en is not None:
            out["description_en"] = desc_en
        if out:
            return out, False
        # Shape differs: keep raw name/title strings found.
        raw = {}
        for key in ("name", "title", "description"):
            val = item.get(key)
            if isinstance(val, str):
                raw[key] = val
        if raw:
            return raw, True
        return {"raw": item}, True
    if isinstance(item, str):
        return {"name_en": item}, True
    return {"raw": item}, True


def build_record(meta, detail, warnings):
    element = meta.get("element") or {}
    identity = meta.get("identity") or {}
    rarity = meta.get("rarity") or {}
    name = meta.get("name") or {}
    positions = meta.get("battle_positions") or []

    record = {
        "id": meta.get("id"),
        "name_en": get_en(name),
        "code_name": meta.get("code_name"),
        "rarity": rarity.get("value"),
        "rarity_name": rarity.get("name"),
        "element_en": get_en(element.get("name")),
        "element_color": element.get("color"),
        "identity_en": get_en(identity.get("name")),
        "battle_positions_en": [get_en(p.get("name")) for p in positions if isinstance(p, dict)],
        "icon": meta.get("icon"),
        "card_icon": meta.get("card_icon"),
    }

    skills_raw = detail.get("skills")
    skills = []
    mismatches = 0
    if isinstance(skills_raw, list):
        for item in skills_raw:
            reduced, mismatch = reduce_skill(item)
            if mismatch:
                mismatches += 1
            skills.append(reduced)
    elif skills_raw is not None:
        reduced, mismatch = reduce_skill(skills_raw)
        mismatches += 1 if mismatch else 0
        skills = [reduced]
    record["skills"] = skills

    cid = record["id"]
    name_ru = CHARACTERS_RU.get(cid)
    if name_ru is None:
        warnings.append(
            "id %s: name_en %r not in character dictionary -> name_ru is null" % (cid, record["name_en"])
        )
        name_ru_with_title = None
    else:
        name_ru_with_title = NAME_RU_WITH_TITLE.get(cid, name_ru)

    element_ru = ELEMENTS_RU.get(record["element_en"])
    if element_ru is None:
        warnings.append(
            "id %s: element_en %r not in element dictionary -> element_ru is null" % (cid, record["element_en"])
        )

    identity_ru = IDENTITIES_RU.get(record["identity_en"])
    if identity_ru is None:
        warnings.append(
            "id %s: identity_en %r not in identity dictionary -> identity_ru is null" % (cid, record["identity_en"])
        )

    record["name_ru"] = name_ru
    record["name_ru_with_title"] = name_ru_with_title
    record["element_ru"] = element_ru
    record["identity_ru"] = identity_ru
    return record, mismatches


def main():
    index = fetch_json(BASE_URL + "/index.json")
    if not isinstance(index, list):
        raise SystemExit("index.json is not a JSON array")

    existing_ids = []
    if os.path.exists(OUT_PATH):
        try:
            with open(OUT_PATH, "r", encoding="utf-8") as fh:
                existing = json.load(fh)
            if isinstance(existing, list):
                existing_ids = [r.get("id") for r in existing if isinstance(r, dict)]
        except (OSError, ValueError):
            existing_ids = []

    playable = [r for r in index if isinstance(r, dict) and r.get("playable") is True]
    playable.sort(key=lambda r: r.get("id"))

    records = []
    warnings = []
    mismatch_skills = 0
    mismatch_chars = 0
    for meta in playable:
        cid = meta.get("id")
        detail = fetch_json("%s/%s.json" % (BASE_URL, cid))
        record, mismatches = build_record(meta, detail, warnings)
        records.append(record)
        mismatch_skills += mismatches
        if mismatches:
            mismatch_chars += 1

    records.sort(key=lambda r: r.get("id"))

    produced_ids = set(r.get("id") for r in records)
    for old_id in existing_ids:
        if old_id not in produced_ids:
            warnings.append("id %s was in the existing output file but is not in the new data" % old_id)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    text = json.dumps(records, ensure_ascii=False, indent=2) + "\n"
    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)

    os.makedirs(os.path.dirname(JS_PATH), exist_ok=True)
    js_text = "window.SILVER_PALACE_CHARACTERS = " + text.rstrip("\n") + ";\n"
    with open(JS_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js_text)

    size = os.path.getsize(OUT_PATH)
    js_size = os.path.getsize(JS_PATH)
    print("index records: %d" % len(index))
    print("playable characters: %d" % len(playable))
    print("output path: %s" % os.path.relpath(OUT_PATH, ROOT))
    print("output size: %d bytes" % size)
    print("js path: %s" % os.path.relpath(JS_PATH, ROOT))
    print("js size: %d bytes" % js_size)
    if mismatch_skills:
        print("skill shape mismatches: %d skills in %d characters" % (mismatch_skills, mismatch_chars))
    else:
        print("skill shape mismatches: 0")
    for warning in warnings:
        print("WARNING: %s" % warning)


if __name__ == "__main__":
    main()
