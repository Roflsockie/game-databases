#!/usr/bin/env python3
"""Add Russian skills, upgrade priority and portraits to Silver Palace data.

Sources: donatmania.com (Russian skill descriptions) and files.redrose.wiki
(character portraits). Standard library only.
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
PORTRAIT_URL = "https://files.redrose.wiki/p/UI/Common/Atlas/Icon/Character/CharacterBust/T_Character_Bust_%s.png"
USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120 Safari/537.36"
)
TIMEOUT = 60
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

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
}

# From trashexpert.ru guide "Silver Palace гайд по прокачке персонажей",
# table "Порядок прокачки для каждого персонажа" and passive notes.
PRIORITY = {
    1001: (
        "Навык → стандартная атака → ультимейт",
        "Заряженный выстрел и навык с тремя ударами дают основную долю урона.",
    ),
    1002: (
        "Навык → стандартная атака → ультимейт",
        "Заряженный выстрел и навык с тремя ударами дают основную долю урона.",
    ),
    1501: (
        "Стандартная атака → навык → ультимейт",
        "Сила «Закалки» зависит от стандартной атаки.",
    ),
    1503: (
        "Стандартная атака и навык одновременно → ультимейт",
        "Комбо и трости чередуются по скорости набора ярости, поэтому оба навыка важны.",
    ),
    1008: (
        "Стандартная атака → навык → ультимейт",
        "Всё внутри Контрактного круга зависит от стандартной атаки.",
    ),
    1004: (
        "Навык → стандартная атака → ультимейт",
        "«Нулевая оболочка» немного сильнее, оба навыка качаются почти одновременно.",
    ),
    1009: (
        "Стандартная атака → навык → ультимейт",
        "Заряженная вращающаяся атака относится к стандартной атаке и даёт больше всего урона.",
    ),
    1006: (
        "Навык → стандартная атака → ультимейт",
        "Апперкот и «Серебряный удар» дают большую часть урона.",
    ),
    1502: (
        "Только навык",
        "«Текучий щит» — единственный навык, уровень которого чувствуется всей командой. Пассивную способность открой один раз.",
    ),
    1003: (
        "Только навык",
        "Лечение находится в навыке. Пассивную способность открой один раз.",
    ),
    1504: (
        "Навыки не нужны",
        "Сначала открой пассивную способность один раз (3 750 унций). Качай ATK и уровень персонажа.",
    ),
    1505: (
        "Навыки не нужны",
        "Усиления фиксированные, хватает 50-го уровня. Пассивную способность открой один раз.",
    ),
    1007: (
        "Только пассивная способность",
        "Всё усиление команды на 8% даёт пассивная способность, открой её один раз. Навыки можно не качать.",
    ),
    1005: (
        "Только пассивная способность",
        "Всё усиление команды на 8% даёт пассивная способность, открой её один раз. Навыки можно не качать.",
    ),
    1016: (
        "Навыки не нужны",
        "Дебафф Альбы и усиление команды фиксированные, хватает 50-го уровня. Пассивную способность открой один раз.",
    ),
}


def fetch_bytes(url, user_agent):
    req = urllib.request.Request(url, headers={"User-Agent": user_agent})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return resp.read()


def fetch_text(url):
    return fetch_bytes(url, USER_AGENT).decode("utf-8")


def clean_text(text):
    text = html.unescape(text)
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
        self.capture = None  # "h3", "kind" or "p"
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
        # Self-closing tags do not change nesting.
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


def parse_page(page):
    parser = SkillParser()
    parser.feed(page)
    parser.close()
    return parser.skills


def main():
    with open(DATA_PATH, "r", encoding="utf-8") as fh:
        records = json.load(fh)
    if not isinstance(records, list):
        raise SystemExit("characters.json is not a JSON array")

    os.makedirs(PORTRAIT_DIR, exist_ok=True)
    warnings = []

    for record in records:
        cid = record.get("id")
        slug = SLUGS.get(cid)
        skills_ru = []
        if slug is None:
            warnings.append("id %s: no donatmania slug in mapping, skills_ru left empty" % cid)
        else:
            page = fetch_text(PAGE_URL % slug)
            skills_ru = parse_page(page)
            # Deduplicate identical articles, keep first.
            seen = set()
            unique = []
            for skill in skills_ru:
                key = (skill["name_en"], skill["description_ru"])
                if key in seen:
                    continue
                seen.add(key)
                unique.append(skill)
            skills_ru = unique
            if len(skills_ru) < 4 or any(not s["description_ru"] for s in skills_ru):
                warnings.append(
                    "id %s (%s): parsed %d skills, %d with empty description"
                    % (
                        cid,
                        slug,
                        len(skills_ru),
                        sum(1 for s in skills_ru if not s["description_ru"]),
                    )
                )

        record["portrait"] = "assets/portraits/%s.png" % cid
        record["skills_ru"] = skills_ru
        priority = PRIORITY.get(cid)
        if priority is None:
            warnings.append("id %s: no priority mapping" % cid)
            record["priority_ru"] = None
            record["priority_note_ru"] = None
        else:
            record["priority_ru"] = priority[0]
            record["priority_note_ru"] = priority[1]

        # Download portrait.
        png = fetch_bytes(PORTRAIT_URL % cid, "game-databases-fetch/1.0")
        path = os.path.join(PORTRAIT_DIR, "%s.png" % cid)
        with open(path, "wb") as fh:
            fh.write(png)
        if not png.startswith(PNG_SIGNATURE) or len(png) <= 1000:
            warnings.append(
                "id %s: portrait check failed (size %d bytes, png signature %s)"
                % (cid, len(png), png.startswith(PNG_SIGNATURE))
            )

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
    for record in records:
        cid = record.get("id")
        path = os.path.join(PORTRAIT_DIR, "%s.png" % cid)
        size = os.path.getsize(path) if os.path.exists(path) else 0
        print(
            "id %s: skills_ru=%d, portrait=%d bytes"
            % (cid, len(record.get("skills_ru") or []), size)
        )
    print("output: %s (%d bytes)" % (os.path.relpath(DATA_PATH, ROOT), os.path.getsize(DATA_PATH)))
    print("js: %s (%d bytes)" % (os.path.relpath(JS_PATH, ROOT), os.path.getsize(JS_PATH)))
    if warnings:
        sys.exit(0)


if __name__ == "__main__":
    main()
