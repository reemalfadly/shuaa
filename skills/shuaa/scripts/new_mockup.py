#!/usr/bin/env python3
"""Create a new Shuaa mockup from the bundled starter.

  python new_mockup.py <target-folder> [--lang ar|en] [--title NAME] [--content my.json]
                       [--vendor] [--font ibm-plex-sans-arabic:400,700 --font zain:300,800]

* Copies templates/starter to <target-folder> (refuses to overwrite a non-empty folder).
* Fills every {{PLACEHOLDER}} in index.html from the matching content.<lang>.json, then from --content
  (your own JSON with any of the same keys), then --title. Values are HTML-escaped.
* --vendor runs tools/vendor.py in the new folder (downloads three.js, and fonts if --font is given).
Prints any placeholder left unfilled.
"""
import argparse, html, json, re, shutil, subprocess, sys
from pathlib import Path

for _s in (sys.stdout, sys.stderr):  # Arabic file names and messages print safely on any console encoding
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

SKILL = Path(__file__).resolve().parent.parent
TEMPLATE = SKILL / "templates" / "starter"


def use_latin_font(target):
    """For an English mockup, point --font-body and --font-display at the first vendored Latin family."""
    fonts = target / "vendor" / "fonts.css"
    if not fonts.exists():
        return
    families = []
    for fam in re.findall(r"font-family:\s*'([^']+)'", fonts.read_text(encoding="utf-8")):
        if fam not in families:
            families.append(fam)
    latin = [f for f in families if f not in ("IBM Plex Sans Arabic", "Zain")]
    if not latin:
        return
    tokens = target / "css" / "tokens.css"
    css = tokens.read_text(encoding="utf-8")
    stack = f'"{latin[0]}", "Segoe UI", system-ui, sans-serif;'
    css = re.sub(r"--font-body:[^;]*;", "--font-body:    " + stack, css, count=1)
    css = re.sub(r"--font-display:[^;]*;", "--font-display: " + stack, css, count=1)
    tokens.write_text(css, encoding="utf-8")
    print(f"css/tokens.css now uses '{latin[0]}' for body and display text.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("target")
    ap.add_argument("--lang", default="ar", choices=["ar", "en"])
    ap.add_argument("--title")
    ap.add_argument("--content", help="JSON file with placeholder values that override the defaults")
    ap.add_argument("--vendor", action="store_true", help="download three.js (and fonts) now")
    ap.add_argument("--font", action="append", default=[], help="passed to tools/vendor.py")
    a = ap.parse_args()

    template, content_dir = TEMPLATE, SKILL / "templates"
    target = Path(a.target).resolve()
    if target.exists() and any(target.iterdir()):
        sys.exit(f"{target} exists and is not empty: choose a new folder.")
    shutil.copytree(template, target, dirs_exist_ok=True, ignore=shutil.ignore_patterns("__pycache__", "node_modules", "deliverables"))

    values = json.loads((content_dir / f"content.{a.lang}.json").read_text(encoding="utf-8"))
    user = json.loads(Path(a.content).read_text(encoding="utf-8")) if a.content else {}
    values.update(user)
    if a.title:
        values["TITLE"] = a.title
        if "WORDMARK_LABEL" not in user:  # the store's wordmark follows the title unless the content file says otherwise
            values["WORDMARK_LABEL"] = a.title

    index = target / "index.html"
    text = index.read_text(encoding="utf-8")
    text = re.sub(r"\{\{([A-Z0-9_]+)\}\}", lambda m: html.escape(str(values[m.group(1)])) if m.group(1) in values else m.group(0), text)
    index.write_text(text, encoding="utf-8")
    left = sorted(set(re.findall(r"\{\{([A-Z0-9_]+)\}\}", text)))
    print(f"Created {target}")
    if left:
        print("Unfilled placeholders: " + ", ".join(left))

    if a.vendor:
        cmd = [sys.executable, str(target / "tools" / "vendor.py")]
        for f in a.font:
            cmd += ["--font", f]
        r = subprocess.run(cmd, cwd=target)
        if r.returncode:
            print("vendor.py failed: the mockup still opens in its no-WebGL version. Re-run it when online.")
        elif a.lang == "en":
            use_latin_font(target)
    print(f"Open: {index.as_uri()}")


if __name__ == "__main__":
    main()
