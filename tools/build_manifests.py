#!/usr/bin/env python3
"""Regenerate everything that is derived from the content folders:

  * data/*.json          manifests read by the index pages
  * shared header/footer  the <script> tag (with breadcrumbs, sibling links,
                          prev/next) injected into every page
  * SEO <head> block      description, Open Graph, favicon
  * sitemap.xml, robots.txt

Usage:  python3 tools/build_manifests.py
Run it after adding or removing any report. It is safe to run repeatedly.

To keep a hand-written card summary, set "summary_locked": true on that entry
in the JSON file; the script will then leave its "summary" alone.
"""
from datetime import date, timedelta
import html
import json
import os
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
DATA = SITE / "data"
# Published address used for sitemap.xml and social previews.
BASE_URL = "https://edbilous.github.io/finaware-site/"

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

NAV = [("news", "Financial News"), ("market", "Market Overview"), ("literacy", "Financial Literacy"),
       ("learn", "Learning Hub"), ("companies", "Company Analysis"), ("about", "About Us")]

CHAPTERS = [
    ("01-foundation", "foundation", "My Foundation", "Post 0",
     "Family budget: income, expenses and what you can actually invest."),
    ("02-discipline", "discipline", "My Starting Discipline", "Posts 1–2",
     "The inflation gap, why waiting costs money, and the commitment to start."),
    ("03-identity", "identity", "My Investor Identity", "Posts 3–14",
     "Seven investing principles and your profile: goals, horizon, risk, behaviour."),
    ("04-asset-rules", "asset_rules", "My Asset Rules", "Post 15",
     "How to tell a valuable asset from a bad one."),
    ("05-never-do", "never_do", "What I Will Never Do", "Posts 16–23",
     "The seven ways money gets lost, named and ruled out."),
    ("06-crash-protocol", "crash_protocol", "My Crash Protocol", "Posts 24–31",
     "Actions decided in advance for −10%, −20%, −35% and worse."),
    ("07-emotional-guardrails", "emotional_guardrails", "My Emotional Guardrails", "Posts 32–38",
     "Catching fear, greed, panic and overconfidence in yourself."),
    ("08-portfolio", "portfolio", "My Portfolio Construction", "Posts 39–50",
     "Volatility, diversification and how the pieces fit together."),
    ("09-declaration", "declaration", "My Investment Declaration", "Posts 51–54",
     "The signed summary of everything above."),
    ("10-constitution", None, "Investor Constitution", "Posts 51–54 · Appendix B",
     "Bonus chapter: the long-form rules behind the declaration."),
]
# Chapters whose simulator already writes to the Rulebook itself.
SAVES_ITSELF = {"asset_rules"}

ASSETS = [
    ("stocks", "Stocks", "Owning a slice of a company: price, earnings, dividends."),
    ("bonds", "Bonds", "Lending money for interest: yield, duration, credit risk."),
    ("etfs", "ETFs", "One fund, many holdings: indexing, costs, tracking."),
    ("options", "Options", "The right, not the obligation: calls, puts, premiums."),
    ("futures", "Futures", "Agreeing a price today for delivery later: margin and leverage."),
    ("crypto", "Crypto", "Digital assets: blockchains, custody, volatility."),
    ("real-estate", "Real Estate", "Property and REITs: rent, leverage, cycles."),
]

ANALYSES = [("full-analysis", "Full Analysis", "Full Company Analysis"),
            ("fair-price", "Fair Price", "Fair Price Valuation"),
            ("12-questions", "12 Questions", "12 Questions Deep Analysis")]

FREE_TYPE = {"Daily": "daily", "Saturday": "saturday", "Sunday Weekly": "sunday"}


# ------------------------------------------------------------------ helpers
def human(d):
    y, m, dd = d.split("-")
    return f"{int(dd)} {MONTHS[int(m) - 1]} {y}"


def short(d):
    y, m, dd = d.split("-")
    return f"{int(dd)} {MONTHS[int(m) - 1][:3]} {y}"


def clean(s):
    s = re.sub(r"<[^>]+>", " ", s)
    return html.unescape(re.sub(r"\s+", " ", s)).strip()


def body_of(text):
    return re.sub(r"<(style|script)\b.*?</\1>", "", text, flags=re.S | re.I)


def by_class(text, cls):
    pat = rf'<(div|p|span|li)\b[^>]*class="[^"]*\b{cls}\b[^"]*"[^>]*>(.*?)</\1>'
    return [clean(m.group(2)) for m in re.finditer(pat, text, re.S)]


def tags(text, tag):
    return [clean(m) for m in re.findall(rf"<{tag}\b[^>]*>(.*?)</{tag}>", text, re.S | re.I)]


META_SKIP = re.compile(r"^(Source|Sources|Prepared|Four-agent|Includes|Only rows|CFTC schedule|Agent|"
                       r"Individual source|Physical commodities|WTI is|Right of zero|Positive =|Horizontal:|Net contracts|Weekly change in net|Hover|Tap )", re.I)


def prose(text, n=3, lo=45, hi=230):
    out = []
    for t in tags(text, "p") + tags(text, "li"):
        if lo <= len(t) <= hi and not META_SKIP.match(t) and t not in out:
            out.append(t)
        if len(out) == n:
            break
    return out


def page_title(text):
    m = re.search(r"<title>(.*?)</title>", text, re.S)
    return clean(m.group(1)) if m else ""


def first_h1(text):
    h = tags(text, "h1")
    return h[0] if h else ""


def trim(s, n=150):
    return s if len(s) <= n else s[:n - 1].rsplit(" ", 1)[0] + "…"


def load(name):
    p = DATA / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def merge_locked(new, old):
    """Keep hand-edited summaries (summary_locked) from a previous manifest."""
    if not old:
        return new
    locked = {e["id"]: e for e in (old if isinstance(old, list) else []) if e.get("summary_locked")}
    for e in new:
        if e["id"] in locked:
            e["summary"] = locked[e["id"]]["summary"]
            e["summary_locked"] = True
    return new


def dump(name, obj):
    old = load(name)
    if isinstance(obj, list):
        obj = merge_locked(obj, old)
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


# ------------------------------------------------------------------ manifests
def news():
    free, paid = [], []
    for f in sorted((SITE / "news/free").glob("*.html"), reverse=True):
        t = f.read_text(encoding="utf-8")
        b = body_of(t)
        kind = "Daily"
        tt = page_title(t)
        for k in FREE_TYPE:
            if tt.startswith(f"{k} brief,"):
                kind = k
        h = first_h1(b) or f"{kind} Brief"
        mood = (by_class(b, "mood") or [""])[0]
        points = by_class(b, "ttext") or by_class(b, "headline")
        issue = date.fromisoformat(f.stem)
        free.append({"week_id": (issue - timedelta(days=issue.weekday())).isoformat(),
                     "access": "free", "published_at": f.stem, "id": f.stem, "title": h, "date": f.stem, "type": FREE_TYPE[kind], "label": kind,
                     "headline": trim(mood or (points[0] if points else h), 120),
                     "url": f"news/free/{f.name}", "summary": [trim(p) for p in points[:3]]})
    for f in sorted((SITE / "news/paid").glob("*.html"), reverse=True):
        b = body_of(f.read_text(encoding="utf-8"))
        items = []
        for m in re.finditer(r"<(div|p|li|td|span)\b[^>]*>(.*?)</\1>", b, re.S):
            k = re.match(r"key takeaways?\s*[:\u2014\u2013-]?\s*(.+)", clean(m.group(2)), re.I)
            if k and k.group(1) not in items:
                items.append(k.group(1))
        items = [x for x in items if not re.search(
            r"sections|Agent|Research-only|source records|measured series|illustrative analyst|"
            r"not personali[sz]ed|dated URLs", x)]
        headline = first_h1(b)
        if headline == "Weekly Financial Markets Report":
            cover = clean(b.split("</h1>", 1)[-1])
            if "Headline" in cover[:180]:
                headline = cover.split("Headline", 1)[1].strip().split(". ", 1)[0]
            else:
                lead = re.search(r"</h1>\s*<p>(.*?)</p>(?:\s*<h2>(.*?)</h2>)?", b, re.S)
                if lead:
                    headline = clean(lead[2] or lead[1])
        # The first two editions explicitly cover Monday through Sunday.
        start = date.fromisoformat(f.stem)
        span = 6 if f.stem in {"2026-07-06", "2026-07-13"} else 4
        paid.append({"week_id": f.stem, "access": "premium", "published_at": None,
                     "period_start": f.stem, "period_end": (start + timedelta(days=span)).isoformat(),
                     "id": f.stem, "title": "Weekly Financial Report", "date": f.stem, "type": "paid",
                     "label": "Premium Research", "headline": trim(headline, 120),
                     "url": f"news/paid/{f.name}", "summary": [trim(x) for x in items[:3]]})
    dump("news-free.json", free)
    dump("news-paid.json", paid)
    return free, paid


def market():
    labels = (load("labels.json") or {}).get("cot", {})
    weeks = {}
    for kind in ("sectors", "cot"):
        for f in (SITE / "market" / kind).glob("*.html"):
            b = body_of(f.read_text(encoding="utf-8"))
            if kind == "cot":
                pts = [x for x in by_class(b, "cols")[1:4]] or prose(b)
                pts = pts or prose(b, lo=30)
            else:
                pts = prose(b)
            entry = {"title": trim(first_h1(b) or page_title(b), 110), "url": f"market/{kind}/{f.name}",
                     "summary": [trim(p) for p in pts[:3]]}
            if kind == "cot" and f.stem in labels:
                entry["badge"] = labels[f.stem]
            weeks.setdefault(f.stem, {"id": f.stem, "date": f.stem})[kind[:-1] if kind == "sectors" else kind] = entry
    paid = {p.stem for p in (SITE / "news/paid").glob("*.html")}
    out = []
    for wk in sorted(weeks, reverse=True):
        w = weeks[wk]
        w["paid"] = f"news/paid/{wk}.html" if wk in paid else None
        out.append(w)
    dump("market-weeks.json", out)
    return out


def literacy():
    out = []
    for folder, cid, title, posts, theme in CHAPTERS:
        d = SITE / "literacy" / folder
        out.append({"id": folder, "rulebook_id": cid, "title": title, "posts": posts, "theme": theme,
                    "number": int(folder[:2]) if int(folder[:2]) <= 9 else None,
                    "bonus": cid is None,
                    "lesson": f"literacy/{folder}/lesson.html",
                    "simulator": f"literacy/{folder}/simulator.html" if (d / "simulator.html").exists() else None})
    dump("literacy.json", out)
    return out


def learn():
    out = [{"id": s, "name": n, "description": desc, "lessons": f"learn/{s}/index.html",
            "simulator": f"learn/{s}/simulator.html"} for s, n, desc in ASSETS]
    dump("learn.json", out)
    return out


DATE_IN_TEXT = re.compile(r"\b(\d{1,2}) (" + "|".join(MONTHS) + r") (20\d\d)\b|\b(" + "|".join(MONTHS) +
                          r") (\d{1,2}), (20\d\d)\b")


def newest_date(text):
    best = None
    for m in DATE_IN_TEXT.finditer(body_of(text)[:60000]):
        if m.group(1):
            d, mo, y = m.group(1), m.group(2), m.group(3)
        else:
            mo, d, y = m.group(4), m.group(5), m.group(6)
        iso = f"{y}-{MONTHS.index(mo) + 1:02d}-{int(d):02d}"
        if iso <= "2026-12-31" and (best is None or iso > best):
            best = iso
    for m in re.finditer(r"\b(20\d\d-\d\d-\d\d)\b", body_of(text)[:60000]):
        iso = m.group(1)
        if iso <= "2026-12-31" and (best is None or iso > best):
            best = iso
    return best


def companies():
    meta = load("companies-meta.json") or {}
    out = []
    for d in sorted(p for p in (SITE / "companies").iterdir() if p.is_dir()):
        t = d.name.upper()
        analyses, dates = [], []
        for slug, shortname, full in ANALYSES:
            f = d / f"{slug}.html"
            if f.exists():
                txt = f.read_text(encoding="utf-8")
                nd = newest_date(txt)
                if nd:
                    dates.append(nd)
                analyses.append({"kind": slug, "title": full, "url": f"companies/{d.name}/{slug}.html",
                                 "date": nd, "summary": trim((prose(body_of(txt), 1, 60, 400) or [""])[0], 220)})
        m = meta.get(t, {})
        out.append({"id": d.name, "ticker": t, "name": m.get("name", t), "sector": m.get("sector", "Other"),
                    "count": len(analyses), "newest": max(dates) if dates else None,
                    "url": f"companies/{d.name}/index.html", "analyses": analyses})
    dump("companies.json", out)
    return out


# ------------------------------------------------------------------ company hubs
HUB = """<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t}: {name} | Finaware</title>
<link rel="stylesheet" href="../../assets/css/site.css">
</head>
<body class="fw-page" data-section="companies">
<header class="band"><div class="wrap">
  <h1 class="display">{t}</h1>
  <p><strong>{name}</strong>, {sector_lc}. {count} published {noun}: read the full analysis first, then the valuation.</p>
</div></header>
<main class="wrap page">
  <ol class="hub">
{cards}
  </ol>
  <p class="back"><a class="link" href="../index.html">All companies</a></p>
</main>
</body>
</html>
"""


def company_hubs(comps):
    for c in comps:
        cards = []
        for i, a in enumerate(c["analyses"], 1):
            when = f'<time datetime="{a["date"]}">{short(a["date"])}</time>' if a["date"] else ""
            cards.append(
                f'    <li><a href="{a["kind"]}.html">'
                f'<span class="hub-step">{i}</span><span class="hub-body"><strong>{a["title"]}</strong>'
                f'<span class="hub-sum">{html.escape(a["summary"])}</span>{when}</span></a></li>')
        (SITE / "companies" / c["id"] / "index.html").write_text(HUB.format(
            t=c["ticker"], name=html.escape(c["name"]), sector_lc=html.escape(c["sector"]), count=c["count"],
            noun="analyses" if c["count"] != 1 else "analysis", cards="\n".join(cards)), encoding="utf-8")


# ------------------------------------------------------------------ chrome injection
def context(rel, comps_by_id, free_ids, paid_ids, market_ids):
    """Breadcrumbs and contextual links for one page (rel = posix path from site root)."""
    parts = rel.split("/")
    sec = parts[0] if len(parts) > 1 else "home"
    label = dict(NAV).get(sec)
    crumbs = [["Home", "index.html"]]
    ctx = {"section": sec, "crumbs": crumbs, "top": [], "bottom": [], "subnav": [], "rule": None}
    if sec == "home" or rel == "404.html":
        ctx["crumbs"] = []
        return ctx
    crumbs.append([label, f"{sec}/index.html"])
    name = parts[-1]
    stem = name[:-5]

    if sec == "news" and len(parts) == 3:
        tab = parts[1]
        crumbs.append(["Free briefs" if tab == "free" else "Paid weekly", f"news/index.html#{tab}"])
        crumbs.append([human(stem), None])
        ids = free_ids if tab == "free" else paid_ids
        i = ids.index(stem) if stem in ids else -1
        if i > 0:
            ctx["bottom"].append(["Newer", f"news/{tab}/{ids[i - 1]}.html"])
        if 0 <= i < len(ids) - 1:
            ctx["bottom"].append(["Older", f"news/{tab}/{ids[i + 1]}.html"])
        if tab == "paid" and stem in market_ids:
            ctx["top"].append(["This week in Market Overview", f"market/index.html#week-{stem}"])
    elif sec == "market" and name == "barometer.html":
        crumbs.append(["Market's Barometer", None])
    elif sec == "market" and len(parts) == 3:
        kind = "Sector report" if parts[1] == "sectors" else "COT positioning"
        crumbs.append([f"{kind}, week of {short(stem)}", None])
        ctx["top"].append(["All weeks", f"market/index.html#week-{stem}"])
        if stem in paid_ids:
            ctx["top"].append(["This week's paid report", f"news/paid/{stem}.html"])
    elif sec == "literacy" and name == "rulebook.html":
        crumbs.append(["My Money Rulebook", None])
    elif sec == "literacy" and len(parts) == 3:
        idx = [c[0] for c in CHAPTERS].index(parts[1])
        folder, cid, title, posts, _ = CHAPTERS[idx]
        num = f"Chapter {idx + 1}" if cid else "Bonus"
        has_sim = (SITE / "literacy" / folder / "simulator.html").exists()
        crumbs.append([f"{num}: {title}", None if stem == "lesson" and not has_sim else
                       f"literacy/{folder}/lesson.html"])
        crumbs.append(["Lesson" if stem == "lesson" else "Simulator", None])
        if stem == "lesson" and has_sim:
            ctx["top"].append(["Practice in the simulator", f"literacy/{folder}/simulator.html"])
        if stem == "simulator":
            ctx["top"].append(["Back to lesson", f"literacy/{folder}/lesson.html"])
        if cid:
            ctx["top"].append(["Open My Money Rulebook", "literacy/rulebook.html"])
        rule_here = cid and cid not in SAVES_ITSELF and (stem == "simulator" or not has_sim)
        if rule_here:
            ctx["rule"] = {"id": cid, "title": title}
        if idx > 0:
            p = CHAPTERS[idx - 1]
            ctx["bottom"].append([f"Previous: {p[2]}", f"literacy/{p[0]}/{stem if (SITE / 'literacy' / p[0] / (stem + '.html')).exists() else 'lesson'}.html"])
        if idx < len(CHAPTERS) - 1:
            n = CHAPTERS[idx + 1]
            ctx["bottom"].append([f"Next: {n[2]}", f"literacy/{n[0]}/{stem if (SITE / 'literacy' / n[0] / (stem + '.html')).exists() else 'lesson'}.html"])
    elif sec == "learn" and len(parts) == 3:
        slugs = [a[0] for a in ASSETS]
        i = slugs.index(parts[1])
        nm = ASSETS[i][1]
        crumbs.append([nm, f"learn/{parts[1]}/index.html" if stem == "simulator" else None])
        if stem == "simulator":
            crumbs.append(["Simulator", None])
            ctx["top"].append([f"Back to {nm} lessons", f"learn/{parts[1]}/index.html"])
            if i < len(ASSETS) - 1:
                ctx["bottom"].append([f"Next asset class: {ASSETS[i + 1][1]}", f"learn/{slugs[i + 1]}/index.html"])
        else:
            ctx["top"].append(["Try the simulator", f"learn/{parts[1]}/simulator.html"])
    elif sec == "companies" and len(parts) == 3:
        c = comps_by_id.get(parts[1])
        t = parts[1].upper()
        if stem == "index":
            crumbs.append([t, None])
        else:
            crumbs.append([t, f"companies/{parts[1]}/index.html"])
            crumbs.append([dict((a[0], a[2]) for a in ANALYSES)[stem], None])
            for slug, sname, _ in ANALYSES:
                if c and any(a["kind"] == slug for a in c["analyses"]):
                    ctx["subnav"].append([sname, f"companies/{parts[1]}/{slug}.html", slug == stem])
            ctx["top"].append(["All companies", "companies/index.html"])
    else:
        crumbs[-1][1] = None
    return ctx


HEAD_RE = re.compile(r"\n?<!--fw:head-->.*?<!--/fw:head-->\n?", re.S)
CHROME_RE = re.compile(r"\n?<!--fw:chrome-->.*?<!--/fw:chrome-->\n?", re.S)


# Standalone exports have several different source palettes. Keep the original
# colours as fallbacks for print and for copies opened without the screen CSS.
BRIEF_INK = {
    "FFFFFF": "ink", "D7DEE6": "body", "5A6B7E": "sub", "9AA8B8": "sub",
    "2ECC71": "up", "E74C3C": "down", "F5A623": "gold", "6FB1E0": "blue",
}


def brief_ink(match):
    prefix, value = match.groups()
    role = BRIEF_INK.get(value.upper())
    return f"{prefix}var(--brief-{role}, #{value})" if role else match[0]


def document_style(rel, text):
    if 'assets/css/site.css' in text:
        return None
    if rel.startswith("news/free/"):
        return "brief"
    if rel.startswith("news/paid/"):
        return "weekly"
    if rel.startswith("market/cot/"):
        return "cot"
    if rel.startswith("market/sectors/"):
        return "sector"
    if rel.startswith("companies/"):
        return "company"
    if 'html[data-theme="light"]' in text:
        return "native"
    if rel.startswith(("literacy/09-declaration/", "literacy/10-constitution/")):
        return "night-lesson"
    return "lesson"


def inject(path, rel, ctx, desc):
    text = path.read_text(encoding="utf-8")
    text = HEAD_RE.sub("", text)
    text = CHROME_RE.sub("", text)
    root = "../" * rel.count("/")
    title = page_title(text) or "Finaware"
    head = ["<!--fw:head-->"]
    if not re.search(r'<meta[^>]+name=["\']viewport', text):
        head.append('<meta name="viewport" content="width=device-width, initial-scale=1">')
    own = re.search(r'<meta[^>]+name=["\']description["\'][^>]*content=["\']([^"\']*)', text)
    if own:
        desc = html.unescape(own.group(1))
    else:
        head.append(f'<meta name="description" content="{html.escape(desc)}">')
    head += [f'<meta property="og:title" content="{html.escape(title)}">',
             f'<meta property="og:description" content="{html.escape(desc)}">',
             f'<meta property="og:image" content="{BASE_URL}assets/img/og-image.png">',
             '<meta property="og:type" content="website">',
             f'<link rel="icon" href="{root}assets/img/favicon.svg" type="image/svg+xml">',
             "<!--/fw:head-->"]
    if rel.startswith(("market/sectors/", "news/free/")):
        head.insert(-1, f'<link rel="stylesheet" href="{root}assets/css/reports.css" media="screen">')
    elif (rel.startswith("companies/") and not rel.endswith("/index.html")) or rel.startswith("news/paid/") or rel in (
            "market/barometer.html", "literacy/06-crash-protocol/lesson.html", "literacy/08-portfolio/lesson.html",
            "literacy/09-declaration/simulator.html", "learn/bonds/simulator.html"):
        # SMR uses a fixed reading column even on desktop, with wider tables.
        media = "screen" if rel == "companies/smr/full-analysis.html" else "screen and (max-width: 1024px)"
        head.insert(-1, f'<link rel="stylesheet" href="{root}assets/css/narrow.css" media="{media}">')
    style = document_style(rel, text)
    if style:
        head.insert(-1, f'<link rel="stylesheet" href="{root}assets/css/documents.css" '
                        f'media="screen" data-fw-doc="{style}">')
    if style == "brief":
        # The same KPI class can be positive or negative depending on the day.
        text = re.sub(r"(?<![-\w])(color:\s*)#([a-fA-F0-9]{6})\b", brief_ink, text)
    elif style == "cot":
        # Keep SVG points and lines live when the theme changes, even mid-chart.
        text = text.replace('getComputedStyle(document.body).getPropertyValue("--chart").trim()',
                            '"var(--chart)"')
        # Keep relative heat-map intensity, using a lower opacity on white.
        text = text.replace("',' + alpha.toFixed(2) + ');' + strong",
                            "',calc(' + alpha.toFixed(2) + ' * var(--heat-scale,1)));' + strong")
    head_block = "\n".join(head)
    m = re.search(r"<head[^>]*>", text, re.I)
    cs = re.search(r"<meta[^>]+charset[^>]*>", text, re.I)
    if cs and (not m or cs.start() > m.start()) and cs.start() < 2000:
        m = cs  # keep the charset declaration first
    if m:
        text = text[:m.end()] + "\n" + head_block + text[m.end():]
    else:
        text = head_block + "\n" + text
    data = html.escape(json.dumps(ctx, ensure_ascii=False), quote=True)
    chrome = (f'<!--fw:chrome--><script src="{root}assets/js/chrome.js" data-root="{root}" '
              f'data-ctx="{data}"></script><!--/fw:chrome-->')
    # right after <body>: the header is in place before the first paint
    bm = re.search(r"<body[^>]*>", text, re.I)
    text = (text[:bm.end()] + "\n" + chrome + text[bm.end():]) if bm else (chrome + "\n" + text)
    path.write_text(text, encoding="utf-8")


DESCS = {
    "news": "Daily, Saturday and Sunday market briefs and weekly reports from Finaware.",
    "market": "Market's Barometer, weekly sector reports and COT positioning from Finaware.",
    "literacy": "Financial literacy course: nine chapters, simulators and your own Money Rulebook.",
    "learn": "Learn seven asset classes with lessons and hands-on simulators.",
    "companies": "Independent company analyses and fair-price valuations.",
    "about": "About Finaware: mission, author and disclaimer.",
}


def describe(rel, by_url):
    e = by_url.get(rel)
    if e:
        return trim(" ".join(e)[:300], 155)
    sec = rel.split("/")[0]
    return DESCS.get(sec, "Finaware: market news, research and financial education. Educational content, not financial advice.")


def stamp_barometer():
    """Give the embedded barometer a content-hash query so browsers drop a cached old copy."""
    import hashlib
    v = hashlib.sha1((SITE / "market/barometer.html").read_bytes()).hexdigest()[:10]
    idx = SITE / "market/index.html"
    t = idx.read_text(encoding="utf-8")
    t2 = re.sub(r'src="barometer\.html(\?v=[0-9a-f]+)?"', f'src="barometer.html?v={v}"', t)
    assert t2.count(f"barometer.html?v={v}") == 1, "barometer iframe not found in market/index.html"
    idx.write_text(t2, encoding="utf-8")


def main():
    free, paid = news()
    weeks = market()
    literacy()
    learn()
    comps = companies()
    company_hubs(comps)

    by_url = {}
    for e in free + paid:
        by_url[e["url"]] = [e["headline"]] + e["summary"]
    for w in weeks:
        for k in ("sector", "cot"):
            if k in w:
                by_url[w[k]["url"]] = [w[k]["title"]] + w[k]["summary"]
    for c in comps:
        for a in c["analyses"]:
            by_url[a["url"]] = [f'{c["name"]} ({c["ticker"]}): {a["title"]}.', a["summary"]]

    comps_by_id = {c["id"]: c for c in comps}
    free_ids = [e["id"] for e in free]
    paid_ids = [e["id"] for e in paid]
    market_ids = {w["id"] for w in weeks}
    pages = []
    for p in sorted(SITE.rglob("*.html")):
        rel = p.relative_to(SITE).as_posix()
        if rel.startswith(("tools/", "assets/", "data/")):
            continue
        inject(p, rel, context(rel, comps_by_id, free_ids, paid_ids, market_ids), describe(rel, by_url))
        if rel != "404.html":
            pages.append(rel)

    stamp_barometer()

    urls = "\n".join(f"  <url><loc>{BASE_URL}{html.escape(r[:-10] if r.endswith('index.html') else r)}</loc></url>"
                     for r in pages)
    (SITE / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n', encoding="utf-8")
    (SITE / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE_URL}sitemap.xml\n", encoding="utf-8")
    print(f"free {len(free)} · paid {len(paid)} · weeks {len(weeks)} · companies {len(comps)} · pages {len(pages)}")


if __name__ == "__main__":
    main()
