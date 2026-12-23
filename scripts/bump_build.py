#!/usr/bin/env python3
"""Write the current git short SHA as the site build stamp.

Updates window.BUILD and ?v=... on local asset refs in site/index.html.
Run this before committing a site change so phones fetch fresh files.
"""
import pathlib, re, subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
html_path = ROOT / 'site' / 'index.html'
sha = subprocess.check_output(['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT, text=True).strip()

html = html_path.read_text(encoding='utf-8')
html2 = re.sub(r"window\.BUILD\s*=\s*'[^']*'", "window.BUILD='" + sha + "'", html)
html2 = re.sub(r"(\b(?:src|href)=\"(?!https?:|data:|//)[^\"]+?)\?v=[^\"&]*\"", r'\1?v=' + sha + '"', html2)
if html2 == html:
    # first time: add ?v= to local refs that don't have it
    def add_v(m):
        url = m.group(2)
        if url.startswith(('http', 'data:', '//')) or '?v=' in url:
            return m.group(0)
        return m.group(1) + url + '?v=' + sha + '"'
    html2 = re.sub(r'(\b(?:src|href)=")([^"]+)"', add_v, html)
if "window.BUILD" not in html2:
    html2 = html2.replace('<script src="data/silver-palace.js',
                          "<script>window.BUILD='" + sha + "';</script>\n  <script src=\"data/silver-palace.js", 1)
html_path.write_text(html2, encoding='utf-8')
print('BUILD=' + sha)
