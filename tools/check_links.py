#!/usr/bin/env python3
"""Check every local href/src in the site (plus the links chrome.js and the
manifests generate) and report the ones that do not resolve to a file.

Usage:  python3 tools/check_links.py      (exit code 1 if anything is broken)
"""
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

SITE = Path(__file__).resolve().parent.parent
ATTR = re.compile(r"""<(?:a|link|script|img|iframe|source)\b[^>]*?\b(?:href|src)\s*=\s*(["'])(.*?)\1""", re.S | re.I)
SKIP = re.compile(r"^(https?:|mailto:|tel:|data:|javascript:|#|about:|blob:)", re.I)


def exists(base: Path, url: str) -> bool:
    path = unquote(urlsplit(url).path)
    if not path:
        return True
    target = (base / path).resolve()
    if path.endswith("/"):
        target = target / "index.html"
    return target.exists()


def main():
    broken = []
    pages = 0
    for p in sorted(SITE.rglob("*.html")):
        rel = p.relative_to(SITE).as_posix()
        if rel.startswith("tools/"):
            continue
        pages += 1
        text = p.read_text(encoding="utf-8", errors="replace")
        if "file://" in text or "/Users/" in text:
            broken.append((rel, "contains a file:// or /Users/ path"))
        # skip links built inside JavaScript strings ("+...+") — checked separately
        for m in ATTR.finditer(text):
            url = html.unescape(m.group(2)).strip()
            if SKIP.match(url) or "'+" in url or "+'" in url or "${" in url:
                continue
            if url.startswith("/"):
                broken.append((rel, f"root-relative link {url}"))
                continue
            if not exists(p.parent, url):
                broken.append((rel, url))
        # links carried in the chrome data-ctx
        for m in re.finditer(r'data-root="([^"]*)" data-ctx="([^"]*)"', text):
            root, ctx = m.group(1), json.loads(html.unescape(m.group(2)))
            links = [c[1] for c in ctx["crumbs"] if c[1]] + [l[1] for l in ctx["top"] + ctx["bottom"] + ctx["subnav"]]
            links += [s + "/index.html" for s in ("news", "market", "literacy", "learn", "companies", "about")]
            for u in links:
                if not exists(p.parent, root + u):
                    broken.append((rel, f"chrome link {u}"))
        # Rulebook chapter paths
        for m in re.finditer(r"path:'([^']+)'", text):
            if not exists(p.parent, m.group(1)):
                broken.append((rel, f"rulebook path {m.group(1)}"))

    # links the index pages build from the manifests
    for name in ("news-free.json", "news-paid.json", "market-weeks.json", "literacy.json", "learn.json",
                 "companies.json"):
        blob = (SITE / "data" / name).read_text(encoding="utf-8")
        for u in set(re.findall(r'"((?:news|market|literacy|learn|companies)/[^"#]+\.html)', blob)):
            if not (SITE / u).exists():
                broken.append((f"data/{name}", u))

    for rel, what in broken:
        print(f"BROKEN  {rel}  ->  {what}")
    print(f"{pages} pages checked, {len(broken)} broken links.")
    sys.exit(1 if broken else 0)


if __name__ == "__main__":
    main()
