#!/usr/bin/env python3
"""Static gate for an immersive mockup. Run before recording and before showing anyone.

Checks (each line prints PASS, WARN or FAIL):
  1. No network at runtime: no http(s) URL loaded by HTML, CSS or JS (links in comments are ignored).
  2. Vendored runtime present: vendor/three.global.js (else the mockup shows only its no-WebGL version).
  3. Contrast, WCAG 2.2 AA, for each mode in css/tokens.css:
     text on bg and surface, muted text on bg and surface-2, accent text on bg, text on the accent button (all 4.5:1).
  4. Arabic safety: common letter-splitting patterns in js/ (split(''), Array.from(text), [...text], for-of over text,
     grapheme segmentation). A pattern check, not a proof: read new code too.
  5. Reduced motion handled: the CSS has a prefers-reduced-motion block and JS reads the setting.
  6. Weight budget: own code (html, css, js) under 250 KB; vendor three under 800 KB; fonts under 600 KB.
  7. No unfilled double-brace placeholder left in index.html.
Exit code 1 if any FAIL.
"""
import re, sys
from pathlib import Path

for _s in (sys.stdout, sys.stderr):  # Arabic file names and messages print safely on any console encoding
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
fails = 0


def say(level, msg):
    global fails
    fails += level == "FAIL"
    print(f"{level:4}  {msg}")


def strip_comments(text, kind):
    if kind == "html":
        return re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    if kind == "js":
        text = re.sub(r"(?m)(^|[^:\"'])//.*$", r"\1", text)
    return text


def own_files():
    for p in [ROOT / "index.html", *sorted((ROOT / "css").rglob("*.css")), *sorted((ROOT / "js").rglob("*.js"))]:
        if p.exists():
            yield p


# 1. no runtime network
hits = []
for p in own_files():
    kind = p.suffix.lstrip(".")
    body = strip_comments(p.read_text(encoding="utf-8"), kind)
    for m in re.finditer(r"""(?:src|href|url\(|import\s*\(|fetch\s*\(|['"`])\s*['"`]?(https?://[^\s'"`)]+)""", body):
        if "w3.org/2000/svg" in m.group(1):
            continue
        hits.append(f"{p.relative_to(ROOT)}: {m.group(1)}")
if hits:
    for h in hits:
        say("FAIL", f"runtime network reference: {h}")
else:
    say("PASS", "no CDN or remote URL in HTML, CSS or JS")

# 2. vendor
three = ROOT / "vendor" / "three.global.js"
if three.exists():
    say("PASS", f"vendor/three.global.js present ({three.stat().st_size // 1024} KB)")
else:
    say("WARN", "vendor/three.global.js missing: run  python tools/vendor.py  (only the no-WebGL version will show)")


# 3. contrast
def lum(hex_):
    hex_ = hex_.lstrip("#")
    if len(hex_) == 3:
        hex_ = "".join(c * 2 for c in hex_)
    rgb = [int(hex_[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def ratio(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


tokens = (ROOT / "css" / "tokens.css").read_text(encoding="utf-8")
blocks = {"night": re.search(r":root\s*\{(.*?)\n\}", tokens, re.S),
          "day": re.search(r':root\[data-theme="day"\][^{]*\{(.*?)\n\}', tokens, re.S)}
pairs = [("--text", "--bg", 4.5), ("--text", "--surface", 4.5), ("--text-muted", "--bg", 4.5), ("--text-muted", "--surface-2", 4.5),
         ("--accent-text", "--bg", 4.5), ("--accent-ink", "--accent", 4.5)]
for mode, m in blocks.items():
    if not m:
        say("WARN", f"tokens: {mode} block not found")
        continue
    vals = dict(re.findall(r"(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\b", m.group(1)))
    for fg, bg, need in pairs:
        if fg in vals and bg in vals:
            r = ratio(vals[fg], vals[bg])
            say("PASS" if r >= need else "FAIL", f"contrast {mode}: {fg} on {bg} = {r:.2f}:1 (needs {need})")
        else:
            say("WARN", f"contrast {mode}: {fg} or {bg} is not a hex value in tokens.css, not measured")

# 4. Arabic letter splitting
bad = []
for p in (ROOT / "js").rglob("*.js"):
    code = strip_comments(p.read_text(encoding="utf-8"), "js")
    for pat in (r"\.split\(\s*(''|\"\"|``)\s*\)",
                r"Array\.from\(\s*[\w.]*(text|Text|word|Word|title|Title)[\w.]*\s*\)",
                r"\[\s*\.\.\.\s*[\w.]*(text|Text|word|Word|title|Title)[\w.]*\s*\]",
                r"for\s*\(\s*(?:const|let|var)\s+\w+\s+of\s+[\w.]*(text|Text|word|Word|title|Title)",
                r"Intl\.Segmenter\([^)]*grapheme"):
        bad += [f"{p.name}: {mm.group(0)}" for mm in re.finditer(pat, code)]
say("FAIL" if bad else "PASS", "letter-by-letter text splitting " + ("found: " + "; ".join(bad) if bad else "not found (words and lines only)"))

# 5. reduced motion
css_all = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "css").glob("*.css"))
js_all = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "js").glob("*.js"))
rm_ok = "prefers-reduced-motion" in css_all and "prefers-reduced-motion" in js_all
say("PASS" if rm_ok else "FAIL", "reduced motion handled in CSS and JS" if rm_ok else "prefers-reduced-motion missing in CSS or JS")

# 6. weight
own = sum(p.stat().st_size for p in own_files())
say("PASS" if own <= 250 * 1024 else "WARN", f"own code {own // 1024} KB (budget 250 KB)")
if three.exists():
    say("PASS" if three.stat().st_size <= 800 * 1024 else "WARN", f"three.js {three.stat().st_size // 1024} KB (budget 800 KB)")
fonts = sum(p.stat().st_size for p in (ROOT / "vendor" / "fonts").glob("*.woff2")) if (ROOT / "vendor" / "fonts").exists() else 0
say("PASS" if fonts <= 600 * 1024 else "WARN", f"fonts {fonts // 1024} KB (budget 600 KB)")

# 7. placeholders
left = sorted(set(re.findall(r"\{\{([A-Z0-9_]+)\}\}", (ROOT / "index.html").read_text(encoding="utf-8"))))
say("FAIL" if left else "PASS", ("unfilled placeholders: " + ", ".join(left)) if left else "every placeholder filled")

print(f"\n{'FAILED' if fails else 'OK'}: {fails} failure(s)")
sys.exit(1 if fails else 0)
