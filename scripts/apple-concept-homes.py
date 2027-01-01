#!/usr/bin/env python3
"""Apply the Apple-style concept markup to the hand-written Solid pages (home and TH/FR/ZH homes)."""
import re, sys
from pathlib import Path
DOCS = Path(__file__).resolve().parent.parent / "docs"

ICON = {
    "reference/index.html": "book", "spec.html": "contract", "migration-from-liquid.html": "replace",
    "#playground": "terminal", "benchmark.html": "stopwatch", "github.com/Vendiac/solid": "github",
    "../index.html": "home", "../reference/index.html": "book", "../spec.html": "contract",
    "../migration-from-liquid.html": "replace", "../benchmark.html": "stopwatch",
}

def add_css(s, prefix):
    link = f'<link rel="stylesheet" href="{prefix}assets/apple.css">'
    if link in s: return s
    return s.replace(f'<link rel="stylesheet" href="{prefix}assets/reference.css">',
                     f'<link rel="stylesheet" href="{prefix}assets/reference.css">\n{link}', 1)

def cards(s):
    def one(m):
        attrs, inner = m.group(1), m.group(2)
        if "ap-card__art" in inner: return m.group(0)
        href = re.search(r'href="([^"]+)"', attrs).group(1)
        icon = ICON.get(href)
        art = f'<span class="ap-card__art">' + (f'<span class="ap-ico ap-i-{icon}" aria-hidden="true"></span>' if icon else "") + "</span>"
        return f'<a class="card-link"{attrs}>{art}{inner}</a>'
    return re.sub(r'<a class="card-link"([^>]*)>(.*?)</a>', one, s, flags=re.S)

def home_en(s):
    if 'class="ap-logo"' in s: return s
    old_hero_start = s.find('<section class="hero" id="overview"')
    map_start = s.find('<section id="docs-map"')
    map_end = s.find('</section>', map_start) + len('</section>')
    hero = s[old_hero_start:map_start]
    docmap = s[map_start:map_end]
    lead = re.search(r'<p class="lead">(.*?)</p>', hero, re.S).group(1)
    actions = re.search(r'<div class="actions">.*?</div>', hero, re.S).group(0)
    map_p = re.search(r'<p>(.*?)</p>', docmap, re.S).group(1)
    map_title = re.search(r'<h2 id="docs-map-title">(.*?)</h2>', docmap, re.S).group(1)
    grid = re.search(r'<div class="cards">.*?</div>\s*</section>', docmap, re.S).group(0)
    grid = grid[:grid.rfind('</section>')].strip()
    new = f'''<section class="hero" id="overview" aria-labelledby="hero-title">
  <img class="ap-logo" src="assets/solid-logo-black.png" width="1024" height="1024" alt="Vendiac Solid logo">
  <h1 id="hero-title">Solid</h1>
  <details class="ap-intro">
    <summary>Start here</summary>
    <p>{lead}</p>
  </details>
  <details class="ap-intro">
    <summary>Help</summary>
    <p>{map_p}</p>
  </details>
  {actions}
  </section>

  <section id="docs-map" aria-labelledby="docs-map-title">
  <div class="callout ap-callout">
    <p><strong>Optional: Vendiac Business stores.</strong> The Vendiac Code Editor in the store admin (Online Store, then Edit code) and <code>vendiac theme pull</code> / <code>vendiac theme push</code> upload code to a live Vendiac Business store. Vendiac Business is currently invite-only during private development, so these are not needed to learn or run Solid. Everything on this site works without them.</p>
  </div>
  <h2 id="docs-map-title">{map_title}</h2>
  {grid}
  </section>

'''
    s = s[:old_hero_start] + new + s[map_end:]
    # the callout now sits at the top; drop the duplicate further down
    dup = s.find('<div class="callout" id="vendiac-business">')
    if dup != -1:
        end = s.find('</div>', dup) + len('</div>')
        s = s[:dup].rstrip("\n") + "\n" + s[end:].lstrip("\n")
        s = s.replace('<div class="callout ap-callout">', '<div class="callout" id="vendiac-business">', 1)
    # tip: remove mascot image, keep the tip text
    s = re.sub(r'\s*<img class="px" src="assets/dev-mascot-cat\.png"[^>]*>', '', s)
    return s

def home_loc(s, prefix="../"):
    if 'class="ap-logo"' in s: return s
    hs = s.find('<section class="hero" id="overview"')
    # localized pages have a duplicated opening section tag; find the hero end
    he = s.find('</section>', hs) + len('</section>')
    hero = s[hs:he]
    h1 = re.search(r'<h1 id="hero-title">(.*?)</h1>', hero, re.S).group(1)
    lead = re.search(r'<p class="lead">(.*?)</p>', hero, re.S).group(1)
    actions = re.search(r'<div class="actions">.*?</div>', hero, re.S).group(0)
    # first paragraph of the "what" section becomes the second intro line
    what = re.search(r'<h2 id="what">.*?</h2>\s*<p>(.*?)</p>', s, re.S).group(1)
    start_lbl, help_lbl = LABELS[prefix_lang(s)]
    new = f'''<section class="hero" id="overview" aria-labelledby="hero-title">
  <img class="ap-logo" src="{prefix}assets/solid-logo-black.png" width="1024" height="1024" alt="Vendiac Solid logo">
  <h1 id="hero-title">{h1}</h1>
  <details class="ap-intro">
    <summary>{start_lbl}</summary>
    <p>{lead}</p>
  </details>
  <details class="ap-intro">
    <summary>{help_lbl}</summary>
    <p>{what}</p>
  </details>
  {actions}
  </section>'''
    return s[:hs] + new + s[he:]

LABELS = {"th": ("เริ่มที่นี่", "ความช่วยเหลือ"), "fr": ("Commencez ici", "Aide"), "zh": ("从这里开始", "帮助")}
def prefix_lang(s):
    return re.search(r'<html lang="([^"]+)"', s).group(1)[:2]

def run():
    p = DOCS / "index.html"; s = p.read_text()
    s = home_en(add_css(s, "")); s = cards(s); p.write_text(s)
    for lang in ("th", "fr", "zh"):
        p = DOCS / lang / "index.html"; s = p.read_text()
        s = home_loc(add_css(s, "../")); s = cards(s); p.write_text(s)
    print("done")
run()
