#!/usr/bin/env python3
"""Checks the colour pairs in assets/styles.css against WCAG AA. Run: python3 _src/contrast.py"""
import os, re, sys
css = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "styles.css")).read()
def tokens(block): return dict(re.findall(r"--([\w-]+):(#[0-9a-fA-F]{6})", block))
light = tokens(css.split(":root{", 1)[1].split("}", 1)[0])
dark = {**light, **tokens(css.split(':root[data-theme="dark"]{', 1)[1].split("}", 1)[0])}
def lum(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def ratio(a, b):
    a, b = sorted((lum(a), lum(b)), reverse=True); return (a + .05) / (b + .05)
TEXT = 4.5; UI = 3.0
PAIRS = [(fg, bg, TEXT) for fg in ("ink", "ink-2", "muted", "accent-text", "low") for bg in ("paper", "surface", "sunk")]
PAIRS += [(fg, bg, TEXT) for fg in ("ink", "ink-2", "muted", "accent-text", "cobalt") for bg in ("sky", "accent-soft")]
PAIRS += [("good", "paper", TEXT), ("good", "surface", TEXT), ("good", "sunk", TEXT), ("accent-ink", "accent", TEXT),
          ("accent-ink", "accent-hover", TEXT), ("cobalt", "paper", TEXT), ("cobalt", "surface", TEXT), ("cobalt", "sunk", TEXT),
          ("bad-ink", "bad-bg", TEXT), ("warn-ink", "warn-bg", TEXT), ("ok-ink", "ok-bg", TEXT), ("info-ink", "info-bg", TEXT),
          ("na-ink", "na-bg", TEXT), ("ink", "sunk", TEXT),
          ("field-line", "paper", UI), ("field-line", "surface", UI), ("field-line", "sunk", UI), ("field-line", "sky", UI),
          ("accent", "paper", UI), ("accent", "sunk", UI), ("accent", "sky", UI), ("accent-ink", "accent-2", UI),
          ("good", "sky", UI), ("ok-ink", "ok-bg", TEXT)]
bad = 0
for name, t in (("light", light), ("dark", dark)):
    for fg, bg, need in PAIRS:
        r = ratio(t[fg], t[bg])
        if r < need: bad += 1; print(f"FAIL {name}: {fg} on {bg} = {r:.2f} (needs {need})")
# fixed footer colours
for fg in ("#d6deea", "#ffffff", "#b9d2f2", "#e6ecf4"):
    for bg in ("#10243f", "#182f4d"):
        r = ratio(fg, bg)
        if r < TEXT: bad += 1; print(f"FAIL navy: {fg} on {bg} = {r:.2f}")
print("all pairs pass" if not bad else f"{bad} failing"); sys.exit(1 if bad else 0)
