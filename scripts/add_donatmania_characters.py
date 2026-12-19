#!/usr/bin/env python3
"""Add the six Silver Palace characters missing from the Red Rose dump.

Source: donatmania.com (Russian stats, skills and portraits). Standard library
only. Records already present by id are left untouched.
"""

import html
import json
import os
import re
import sys
import urllib.request
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "silver-palace", "characters.json")
JS_PATH = os.path.join(ROOT, "site", "data", "silver-palace.js")
PORTRAIT_DIR = os.path.join(ROOT, "site", "assets", "portraits")

PAGE_URL = "https://donatmania.com/wiki/silver-palace/characters/%s"
PORTRAIT_URL = "https://donatmania.com/wiki/silver-palace/h/%s.webp"
USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120 Safari/537.36"
)
TIMEOUT = 60

# From donatmania character pages; priority notes follow the site's guide.
SPECS = [
    {
        "id": 2001,
        "slug": "cordelia",
        "name_en": "Cordelia",
        "priority_ru": "Стандартная атака → ультимейт → навык",
        "priority_note_ru": (
            "Полный удар бензопилой после комбо даёт большую часть урона "
            "и зависит от стандартной атаки."
        ),
    },
    {
        "id": 2002,
        "slug": "morgane",
        "name_en": "Morgane",
        "priority_ru": "Навыки не нужны",
        "priority_note_ru": (
            "Дебафф «Истина без отрицания» и критический шанс резонанса команды "
            "фиксированные, хватает 50-го уровня. Пассивную способность открой один раз."
        ),
    },
    {
        "id": 2003,
        "slug": "susan",
        "name_en": "Susan",
        "priority_ru": "Навыки не нужны",
        "priority_note_ru": (
            "Оба усиления фиксированные, хватает 50-го уровня. "
            "Пассивную способность открой один раз."
        ),
    },
    {
        "id": 2004,
        "slug": "tinsley",
        "name_en": "Tinsley",
        "priority_ru": "Навык → стандартная атака → ультимейт",
        "priority_note_ru": (
            "«Артиллерийская форма» составляет основной урон, "
            "а топор позволяет её заряжать."
        ),
    },
    {
        "id": 2005,
        "slug": "feys",
        "name_en": "Feys",
        "priority_ru": "Только навык",
        "priority_note_ru": (
            "Щит команды находится в навыке. Усиление ATK и заряд ультимейта "
            "дают пассивные способности."
        ),
    },
    {
        "id": 2006,
        "slug": "skink",
        "name_en": "Skink",
        "priority_ru": "Только пассивная способность",
        "priority_note_ru": (
            "Оба командных усиления фиксированные. Разблокируй пассивную способность "
            "один раз и оставь навыки как есть."
        ),
    },
]


def fetch_bytes(url, user_agent=USER_AGENT):
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return resp.read()


def fetch_text(url):
    return fetch_bytes(url).decode("utf-8")


def clean_text(text):
    text = html.unescape(text)
    text = re.sub(r"<!--.*?-->", " ", text, flags=re.S)
    text = re.sub(r"<[^>]*>", "", text)
    text = re.sub(r"\{[^{}]*\}", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


class SkillParser(HTMLParser):
    """Collect (name_en, kind_ru, description_ru) from article.w-hp-sk blocks."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skills = []
        self.article_depth = 0
        self.current = None
        self.capture = None
        self.capture_tag = None
        self.capture_depth = 0
        self.parts = []
        self.desc_depth = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get("class") or "").split()

        if tag == "article":
            if self.article_depth > 0:
                self.article_depth += 1
                return
            if "w-hp-sk" in classes:
                self.article_depth = 1
                self.current = {"name_en": "", "kind_ru": "", "paragraphs": []}
                self.desc_depth = 0
            return

        if self.article_depth == 0 or self.current is None:
            return

        if self.capture is not None:
            if tag == self.capture_tag:
                self.capture_depth += 1
            return

        if tag == "div":
            if "w-hp-sk-d" in classes and self.desc_depth == 0:
                self.desc_depth = 1
            elif self.desc_depth > 0:
                self.desc_depth += 1
            return

        if tag == "h3" and not self.current["name_en"]:
            self._start_capture("h3", tag)
        elif tag == "span" and "w-hp-kind" in classes:
            self._start_capture("kind", tag)
        elif tag == "p" and self.desc_depth > 0:
            self._start_capture("p", tag)

    def _start_capture(self, kind, tag):
        self.capture = kind
        self.capture_tag = tag
        self.capture_depth = 1
        self.parts = []

    def handle_startendtag(self, tag, attrs):
        return

    def handle_data(self, data):
        if self.capture is not None:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if self.article_depth == 0:
            return
        if self.capture is not None:
            if tag == self.capture_tag:
                self.capture_depth -= 1
                if self.capture_depth == 0:
                    self._finish_capture()
            return
        if tag == "div" and self.desc_depth > 0:
            self.desc_depth -= 1
            return
        if tag == "article":
            self.article_depth -= 1
            if self.article_depth == 0:
                self._finish_article()

    def _finish_capture(self):
        text = clean_text("".join(self.parts))
        if self.capture == "h3":
            self.current["name_en"] = text
        elif self.capture == "kind":
            self.current["kind_ru"] = text
        elif self.capture == "p" and text:
            self.current["paragraphs"].append(text)
        self.capture = None
        self.capture_tag = None
        self.parts = []
        self.capture_depth = 0

    def _finish_article(self):
        cur = self.current
        self.current = None
        if cur is None:
            return
        self.skills.append(
            {
                "name_en": cur["name_en"],
                "kind_ru": cur["kind_ru"],
                "description_ru": "\n".join(cur["paragraphs"]),
            }
        )


def parse_facts(page):
    facts = {}
    pattern = re.compile(
        r'<div class="w-fact"[^>]*>\s*<span>(.*?)</span>\s*<em>(.*?)</em>',
        re.S,
    )
    for match in pattern.finditer(page):
        facts[clean_text(match.group(1))] = clean_text(match.group(2))
    return facts


def parse_page(page):
    """Return a dict with name_ru, rarity, element_ru, identity_ru,
    battle_style_ru and skills_ru for one donatmania character page."""
    facts = parse_facts(page)

    name_match = re.search(r"<h1>(.*?)</h1>", page, re.S)
    name_ru = clean_text(name_match.group(1)) if name_match else ""
    name_ru = re.sub(r"\s+в\s+Silver\s+Palace.*$", "", name_ru).strip()

    rarity = None
    rarity_match = re.search(r'class="w-hp-rar[^"]*">\s*([45])\s*★', page)
    if rarity_match is None:
        rarity_match = re.search(r"([45])\s*★", facts.get("Редкость", ""))
    if rarity_match is not None:
        rarity = int(rarity_match.group(1))

    parser = SkillParser()
    parser.feed(page)
    parser.close()
    skills_ru = []
    seen = set()
    for skill in parser.skills:
        key = (skill["name_en"], skill["description_ru"])
        if key in seen:
            continue
        seen.add(key)
        skills_ru.append(skill)

    return {
        "name_ru": name_ru,
        "rarity": rarity,
        "element_ru": facts.get("Элемент") or None,
        "identity_ru": facts.get("Роль") or None,
        "battle_style_ru": facts.get("Стиль боя") or None,
        "skills_ru": skills_ru,
    }


def build_record(spec, parsed):
    return {
        "id": spec["id"],
        "name_en": spec["name_en"],
        "code_name": None,
        "rarity": parsed["rarity"],
        "rarity_name": {5: "Gold", 4: "Purple"}.get(parsed["rarity"]),
        "element_en": None,
        "element_color": None,
        "identity_en": None,
        "battle_positions_en": [],
        "icon": None,
        "card_icon": None,
        "skills": [],
        "name_ru": parsed["name_ru"],
        "name_ru_with_title": parsed["name_ru"],
        "element_ru": parsed["element_ru"],
        "identity_ru": parsed["identity_ru"],
        "portrait": "assets/portraits/%s.webp" % spec["id"],
        "skills_ru": parsed["skills_ru"],
        "priority_ru": spec["priority_ru"],
        "priority_note_ru": spec["priority_note_ru"],
        "battle_style_ru": parsed["battle_style_ru"],
    }


def write_outputs(records):
    text = json.dumps(records, ensure_ascii=False, indent=2) + "\n"
    with open(DATA_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    js_text = "window.SILVER_PALACE_CHARACTERS = " + text.rstrip("\n") + ";\n"
    with open(JS_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js_text)


def main():
    with open(DATA_PATH, "r", encoding="utf-8") as fh:
        records = json.load(fh)
    if not isinstance(records, list):
        raise SystemExit("characters.json is not a JSON array")

    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    existing = {r.get("id") for r in records}
    warnings = []

    for spec in SPECS:
        cid = spec["id"]
        slug = spec["slug"]
        if cid in existing:
            print("id %s (%s): already present, skipped" % (cid, slug))
            continue

        page = fetch_text(PAGE_URL % slug)
        parsed = parse_page(page)
        record = build_record(spec, parsed)

        if not parsed["name_ru"]:
            warnings.append("id %s (%s): no Russian name in h1" % (cid, slug))
        if parsed["rarity"] not in (4, 5):
            warnings.append("id %s (%s): no 4★ or 5★ rarity found" % (cid, slug))
        for field in ("element_ru", "identity_ru", "battle_style_ru"):
            if not parsed[field]:
                warnings.append("id %s (%s): empty %s" % (cid, slug, field))
        if len(parsed["skills_ru"]) < 4 or any(
            not s["description_ru"] for s in parsed["skills_ru"]
        ):
            warnings.append(
                "id %s (%s): parsed %d skills, %d with empty description"
                % (
                    cid,
                    slug,
                    len(parsed["skills_ru"]),
                    sum(1 for s in parsed["skills_ru"] if not s["description_ru"]),
                )
            )

        data = fetch_bytes(PORTRAIT_URL % slug)
        path = os.path.join(PORTRAIT_DIR, "%s.webp" % cid)
        with open(path, "wb") as fh:
            fh.write(data)
        if len(data) <= 1000 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            warnings.append(
                "id %s (%s): portrait check failed (size %d bytes, webp %s)"
                % (cid, slug, len(data), data[8:12] == b"WEBP")
            )

        records.append(record)
        print(
            "id %s (%s): added, name_ru=%s, rarity=%s, element=%s, role=%s, "
            "battle_style=%s, skills=%d, portrait=%d bytes"
            % (
                cid,
                slug,
                parsed["name_ru"],
                parsed["rarity"],
                parsed["element_ru"],
                parsed["identity_ru"],
                parsed["battle_style_ru"],
                len(parsed["skills_ru"]),
                len(data),
            )
        )

    records.sort(key=lambda r: r.get("id"))
    write_outputs(records)

    for warning in warnings:
        print("WARNING: %s" % warning)
    print("characters: %d" % len(records))
    print("output: %s (%d bytes)" % (os.path.relpath(DATA_PATH, ROOT), os.path.getsize(DATA_PATH)))
    print("js: %s (%d bytes)" % (os.path.relpath(JS_PATH, ROOT), os.path.getsize(JS_PATH)))


if __name__ == "__main__":
    sys.exit(main())
