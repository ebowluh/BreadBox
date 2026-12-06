# vendor_three.py
"""
Helper to verify or vendor Three.js r170 locally into ./vendor/three/
so BreadBox runs 100% offline with zero CDN dependencies.

Usage:
    python vendor_three.py          # Download/update ./vendor/three/
    python vendor_three.py --check  # Verify all required files exist locally
"""

import argparse
import os
import posixpath
import re
import sys
import urllib.error
import urllib.request
from collections import deque

THREE_VERSION = "0.170.0"
CDN_BASE = f"https://cdn.jsdelivr.net/npm/three@{THREE_VERSION}/"
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
VENDOR_DIR = os.path.join(ROOT_DIR, "vendor", "three")

ADDON_IMPORT_RE = re.compile(r"""['"]three/addons/([^'"]+)['"]""")
STATIC_SPEC_RE = re.compile(
    r"""(?:^|[;\n])\s*(?:import|export)\s*(?:[^;'"]*?\bfrom\s*)?['"]([^'"]+)['"]"""
)
DYNAMIC_SPEC_RE = re.compile(r"""\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)""")


def discover_project_addons():
    addons = set()
    scan_dirs = [os.path.join(ROOT_DIR, "src")]
    extra_files = [
        os.path.join(ROOT_DIR, "index.html"),
        os.path.join(ROOT_DIR, "debugConsole.js"),
    ]

    files_to_scan = list(extra_files)
    for base_dir in scan_dirs:
        if not os.path.isdir(base_dir):
            continue
        for cur_root, _, filenames in os.walk(base_dir):
            for fname in filenames:
                if fname.endswith((".js", ".mjs")):
                    files_to_scan.append(os.path.join(cur_root, fname))

    for fpath in files_to_scan:
        if not os.path.isfile(fpath):
            continue
        with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
            text = f.read()
        for match in ADDON_IMPORT_RE.findall(text):
            addons.add(posixpath.normpath(f"examples/jsm/{match.lstrip('/')}"))

    return sorted(addons)


def extract_dependencies(rel_path: str, text: str):
    deps = []
    cur_dir = posixpath.dirname(rel_path)
    specs = STATIC_SPEC_RE.findall(text) + DYNAMIC_SPEC_RE.findall(text)

    for spec in specs:
        if spec == "three" or spec.startswith(("http://", "https://", "data:", "blob:")):
            continue
        if spec.startswith("three/addons/"):
            sub = spec[len("three/addons/"):].lstrip("/")
            deps.append(posixpath.normpath(f"examples/jsm/{sub}"))
            continue
        if spec.startswith("./") or spec.startswith("../"):
            resolved = posixpath.normpath(posixpath.join(cur_dir, spec))
            if not resolved.startswith(".."):
                deps.append(resolved)

    return deps


def download_file(rel_path: str) -> bytes:
    url = CDN_BASE + rel_path.lstrip("/")
    req = urllib.request.Request(url, headers={"User-Agent": "BreadBox-Vendor/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def check_local_vendor() -> int:
    discovered_addons = discover_project_addons()
    queue = deque([
        "LICENSE",
        "build/three.module.js",
        *discovered_addons,
    ])
    visited = set()
    missing = []

    while queue:
        rel_path = posixpath.normpath(queue.popleft())
        if rel_path in visited or rel_path.startswith(".."):
            continue
        visited.add(rel_path)

        dest_path = os.path.join(VENDOR_DIR, *rel_path.split("/"))
        if not os.path.isfile(dest_path) or os.path.getsize(dest_path) == 0:
            missing.append(rel_path)
            continue

        if rel_path.endswith((".js", ".mjs")):
            with open(dest_path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
            for dep in extract_dependencies(rel_path, text):
                if dep not in visited:
                    queue.append(dep)

    if missing:
        print("Missing local Three.js file(s):")
        for m in missing:
            print(f"  - vendor/three/{m}")
        return 1

    print(f"Verified {len(visited)} local Three.js file(s) in ./vendor/three/.")
    return 0


def install_local_vendor() -> int:
    os.makedirs(VENDOR_DIR, exist_ok=True)
    discovered_addons = discover_project_addons()
    print(f"Discovered {len(discovered_addons)} Three.js addon import(s) in project:")
    for a in discovered_addons:
        print(f"  - {a}")

    queue = deque([
        "LICENSE",
        "build/three.module.js",
        *discovered_addons,
    ])
    visited = set()
    total_bytes = 0
    saved_count = 0

    while queue:
        rel_path = posixpath.normpath(queue.popleft())
        if rel_path in visited or rel_path.startswith(".."):
            continue
        visited.add(rel_path)

        try:
            raw = download_file(rel_path)
        except urllib.error.HTTPError as exc:
            print(f"ERROR downloading {rel_path}: HTTP {exc.code}", file=sys.stderr)
            return 1
        except urllib.error.URLError as exc:
            print(f"ERROR downloading {rel_path}: {exc.reason}", file=sys.stderr)
            return 1

        dest_path = os.path.join(VENDOR_DIR, *rel_path.split("/"))
        os.makedirs(os.path.dirname(dest_path), exist_ok=True)
        with open(dest_path, "wb") as f:
            f.write(raw)

        total_bytes += len(raw)
        saved_count += 1
        print(f"Saved {rel_path} ({len(raw) / 1024:.1f} KB)")

        if rel_path.endswith((".js", ".mjs")):
            text = raw.decode("utf-8", errors="ignore")
            for dep in extract_dependencies(rel_path, text):
                if dep not in visited:
                    queue.append(dep)

    print(
        f"\nDone! Vendored {saved_count} files ({total_bytes / (1024 * 1024):.2f} MB) "
        f"into {VENDOR_DIR}"
    )
    print("You can now launch BreadBox completely offline.")
    return 0


def main():
    parser = argparse.ArgumentParser(description="Verify or vendor Three.js r170 locally.")
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify all required Three.js files exist in ./vendor/three/ without downloading.",
    )
    args = parser.parse_args()

    if args.check:
        return check_local_vendor()
    return install_local_vendor()


if __name__ == "__main__":
    raise SystemExit(main())