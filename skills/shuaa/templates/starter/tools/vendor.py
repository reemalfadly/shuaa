#!/usr/bin/env python3
"""Vendor the mockup's runtime files from the npm registry, once, at build time.

Nothing big is shipped with the template. This script downloads:
  * three.js (pinned version) and turns its single-file ES module build into a classic
    script that defines window.THREE, so the mockup opens by double-click (no server, no CDN);
  * optionally, web fonts from Fontsource packages (woff2 only, chosen subsets), with a fonts.css.

Every tarball is checked against the registry's sha512 integrity before anything is extracted,
and only the needed files are read from it (no path from the archive is used to write files).

Usage:
  python tools/vendor.py
  python tools/vendor.py --font ibm-plex-sans-arabic:400,600,700 --font zain:300,800
  python tools/vendor.py --three 0.170.0 --subsets arabic,latin
"""
import argparse, base64, hashlib, io, json, os, re, sys, tarfile, urllib.error, urllib.request
from pathlib import Path

for _s in (sys.stdout, sys.stderr):  # Arabic file names and messages print safely on any console encoding
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# A company mirror or proxy can be used by setting NPM_CONFIG_REGISTRY.
REGISTRY = os.environ.get("NPM_CONFIG_REGISTRY", "https://registry.npmjs.org").rstrip("/")
THREE_DEFAULT = "0.170.0"   # the last line whose build/three.module.min.js is one self-contained file
# Known-good integrity of the default version, checked in addition to the registry's own value.
PINNED = {("three", "0.170.0"): "sha512-FQK+LEpYc0fBD+J8g6oSEyyNzjp+Q7Ks1C568WWaoMRLW+TkNNWmenWeGgJjV105Gd+p/2ql1ZcjYvNiPZBhuQ=="}
ROOT = Path(__file__).resolve().parent.parent
VENDOR = ROOT / "vendor"
UA = {"User-Agent": "starter-vendor/1.0"}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def package(name: str, version: str):
    meta = json.loads(get(f"{REGISTRY}/{name}/{version}"))
    dist = meta["dist"]
    if not dist["tarball"].startswith(REGISTRY + "/"):
        sys.exit(f"{name}: the registry pointed to another host ({dist['tarball']}); nothing downloaded.")
    expected = PINNED.get((name, meta["version"]), dist["integrity"])
    if expected != dist["integrity"]:
        sys.exit(f"{name}@{meta['version']}: the registry's integrity differs from the pinned one; nothing downloaded.")
    data = get(dist["tarball"])
    algo, b64 = expected.split("-", 1)
    if algo != "sha512" or hashlib.sha512(data).digest() != base64.b64decode(b64):
        sys.exit(f"Integrity check FAILED for {name}@{meta['version']}: nothing written.")
    return meta["version"], tarfile.open(fileobj=io.BytesIO(data), mode="r:gz")


def read_member(tar: tarfile.TarFile, path: str) -> bytes:
    member = tar.getmember(path)
    if not member.isfile():
        raise SystemExit(f"{path} is not a regular file in the package")
    return tar.extractfile(member).read()


def vendor_three(version: str):
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        sys.exit(f"--three expects a version like {THREE_DEFAULT}")
    ver, tar = package("three", version)
    src = read_member(tar, "package/build/three.module.min.js").decode("utf-8")
    if re.search(r"(^|[;}\s])import\s*[{*'\"]|import\.meta|\bimport\(", src):
        sys.exit(f"three@{ver}: build/three.module.min.js imports other files. Use --three {THREE_DEFAULT} (or older).")
    m = re.search(r"export\s*\{([^}]*)\}\s*;?\s*$", src)
    if not m:
        sys.exit(f"three@{ver}: could not find the final export list.")
    pairs = []
    for part in m.group(1).split(","):
        part = part.strip()
        if not part:
            continue
        local, _, exported = part.partition(" as ")
        pairs.append(f"{(exported or local).strip()}:{local.strip()}")
    body = src[: m.start()]
    out = (f"/* three.js r{ver.split('.')[1]} (MIT, see vendor/three-LICENSE). Classic-script build made by tools/vendor.py. */\n"
           "(function(){\"use strict\";\n" + body + "\nwindow.THREE=Object.freeze({" + ",".join(pairs) + "});\n})();\n")
    VENDOR.mkdir(exist_ok=True)
    (VENDOR / "three.global.js").write_text(out, encoding="utf-8")
    (VENDOR / "three-LICENSE").write_bytes(read_member(tar, "package/LICENSE"))
    print(f"three@{ver} -> vendor/three.global.js ({len(out) // 1024} KB, {len(pairs)} exports)")


def vendor_font(spec: str, subsets):
    name, _, weights = spec.partition(":")
    name, _, fver = name.partition("@")           # optional pin: zain@5.3.0:300,800
    weights = [w.strip() for w in (weights or "400").split(",") if w.strip()]
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", name) or not all(re.fullmatch(r"\d{3}", w) for w in weights) \
            or (fver and not re.fullmatch(r"\d+\.\d+\.\d+", fver)):
        sys.exit(f"--font expects name[@version]:weights, e.g. ibm-plex-sans-arabic:400,700 (got {spec!r})")
    ver, tar = package(f"@fontsource/{name}", fver or "latest")
    fonts_dir = VENDOR / "fonts"
    fonts_dir.mkdir(parents=True, exist_ok=True)
    css_out, n, found = [], 0, []
    for w in weights:
        try:
            css = read_member(tar, f"package/{w}.css").decode("utf-8")
        except KeyError:
            print(f"  ! {name} has no weight {w}, skipped")
            continue
        for block in re.findall(r"/\*[^*]*\*/\s*@font-face\s*\{[^}]*\}", css):
            sub = re.search(r"/\*\s*" + re.escape(name) + r"-([a-z-]+)-\d+-normal\s*\*/", block)
            if not sub or sub.group(1) not in subsets:
                continue
            if sub.group(1) not in found:
                found.append(sub.group(1))
            files = re.findall(r"url\(\./files/([\w.-]+\.woff2)\)", block)
            for f in files:
                if not re.fullmatch(r"[\w.-]+\.woff2", f):
                    continue
                (fonts_dir / f).write_bytes(read_member(tar, f"package/files/{f}"))
                n += 1
            block = re.sub(r",\s*url\(\./files/[\w.-]+\.woff\)\s*format\('woff'\)", "", block)
            css_out.append(block.replace("url(./files/", "url(fonts/"))
    if n == 0:
        sys.exit(f"@fontsource/{name}@{ver}: no woff2 files for weights {weights} and subsets {subsets}.")
    (fonts_dir / f"{name}-LICENSE").write_bytes(read_member(tar, "package/LICENSE"))
    family = re.search(r"font-family:\s*'([^']+)'", css_out[0]).group(1)
    print(f"@fontsource/{name}@{ver}: {n} woff2 files ({', '.join(found)}), family '{family}' (use this name in css/tokens.css)")
    return css_out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--three", default=THREE_DEFAULT, help=f"three.js version (default {THREE_DEFAULT})")
    ap.add_argument("--font", action="append", default=[], help="fontsource-name:weights, e.g. ibm-plex-sans-arabic:400,700")
    ap.add_argument("--subsets", default="arabic,latin", help="comma list, default arabic,latin")
    ap.add_argument("--no-three", action="store_true", help="fonts only")
    a = ap.parse_args()
    try:
        if not a.no_three:
            vendor_three(a.three)
        if a.font:
            subsets = [s.strip() for s in a.subsets.split(",") if s.strip()]
            css = []
            for spec in a.font:
                css += vendor_font(spec, subsets)
            (VENDOR / "fonts.css").write_text("\n\n".join(css) + "\n", encoding="utf-8")
            print("-> vendor/fonts.css")
    except urllib.error.HTTPError as e:
        sys.exit(f"Not found on the registry (HTTP {e.code}): check the version or the font name.")
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        hint = " On macOS, run 'Install Certificates.command' from your Python folder, then retry." if "CERTIFICATE" in str(e) else ""
        sys.exit(f"Network error ({e}).{hint} The mockup still opens: without three.js it shows its no-WebGL version.")


if __name__ == "__main__":
    main()
