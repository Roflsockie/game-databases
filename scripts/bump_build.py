#!/usr/bin/env python3
"""Stage build-stamped hero-guide images and bump the site build stamp.

Copies every *.webp from site/assets/hero-guides/ into
site/assets/hero-guides/<BUILD>/, removes stale stamped directories so only one
remains, and writes window.BUILD + ?v= into site/index.html.
"""
import pathlib
import re
import shutil
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
html_path = ROOT / "site" / "index.html"
assets_dir = ROOT / "site" / "assets" / "hero-guides"
sha = subprocess.check_output(
    ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, text=True
).strip()

# Remove stale stamped directories (short hex names), keep only the new one.
for d in assets_dir.iterdir():
    if d.is_dir() and re.fullmatch(r"[0-9a-f]{7,12}", d.name) and d.name != sha:
        shutil.rmtree(d)

# Stage current images under the stamped directory, including nested piece icons.
stamp_dir = assets_dir / sha
stamp_dir.mkdir(parents=True, exist_ok=True)
for src in assets_dir.rglob("*.webp"):
    if stamp_dir in src.parents:
        continue
    if any(re.fullmatch(r"[0-9a-f]{7,12}", part) for part in src.relative_to(assets_dir).parts[:-1]):
        continue
    rel = src.relative_to(assets_dir)
    dest = stamp_dir / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dest)

# Update the build stamp and ?v= on local refs in index.html.
html = html_path.read_text(encoding="utf-8")
html2 = re.sub(r"window\.BUILD\s*=\s*'[^']*'", "window.BUILD='" + sha + "'", html)
html2 = re.sub(
    r"(\b(?:src|href)=\"(?!https?:|data:|//)[^\"]+?)\?v=[^\"&]*\"",
    r"\1?v=" + sha + '"',
    html2,
)
if html2 == html:

    def add_v(m):
        url = m.group(2)
        if url.startswith(("http", "data", "//")) or "?v=" in url:
            return m.group(0)
        return m.group(1) + url + "?v=" + sha + '"'

    html2 = re.sub(r'(\b(?:src|href)=")([^"]+)"', add_v, html)


if "window.BUILD" not in html2:
    html2 = html2.replace(
        '<script src="data/silver-palace.js',
        "<script>window.BUILD='" + sha + "';</script>\n  <script src=\"data/silver-palace.js",
        1,
    )
html_path.write_text(html2, encoding="utf-8")
print("BUILD=" + sha)