#!/usr/bin/env python3
"""Import: copy the finished reports from the Finaware/ content folder
into the site layout (see SITE_STRUCTURE.md), with URL-safe names and the
broken local links fixed.

Usage:  python3 tools/import_source.py <path-to-Finaware-folder>

Validate all inputs before updating files. Keep site-only pages intact.
Afterwards run:  python3 tools/build_manifests.py
"""
import re
import sys
from datetime import date, timedelta
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
YEAR = 2026
MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]

pending = {}
warnings = []


def read(p: Path) -> str:
    return p.read_text(encoding="utf-8", errors="replace")


def write(rel: str, text: str, source: Path):
    if rel in pending:
        raise ValueError(f"Two reports map to {rel}: {pending[rel][0]} and {source}")
    pending[rel] = (source, text)


def replace_all(text: str, pairs, where: str) -> str:
    for old, new in pairs:
        if old not in text:
            warnings.append(f"{where}: expected link not found: {old}")
        text = text.replace(old, new)
    return text


def ensure_title_lang(text: str, title: str) -> str:
    if not re.search(r"<title>.*?</title>", text, re.S):
        if re.search(r"<head[^>]*>", text):
            text = re.sub(r"(<head[^>]*>)", r"\1\n<title>" + title + "</title>", text, count=1)
        else:
            text = f"<title>{title}</title>\n" + text
    if re.search(r"<html(?![^>]*\blang=)[^>]*>", text):
        text = re.sub(r"<html", '<html lang="en"', text, count=1)
    return text


def human(d: str) -> str:
    y, m, dd = d.split("-")
    return f"{int(dd)} {MONTHS[int(m) - 1]} {y}"


def week_monday(folder: str) -> str:
    """'6-12.07' -> 2026-07-06, '31.08-04.09' -> 2026-08-31."""
    start, end = folder.split("-", 1)
    end_month = end.split(".")[1]
    if "." in start:
        day, month = start.split(".")
    else:
        day, month = start, end_month
    return f"{YEAR}-{int(month):02d}-{int(day):02d}"


# ---------------------------------------------------------------- Block 1
def import_news(src: Path):
    free = src / "Financial_News" / "Free"
    for folder in sorted(p for p in free.iterdir() if p.is_dir()):
        files = [f for f in folder.glob("*.html") if not f.name.startswith("OLD_")]
        if len(files) != 1:
            warnings.append(f"{folder}: expected one brief, found {len(files)}")
            continue
        f = files[0]
        dd, mm = folder.name.split(".")
        iso = f"{YEAR}-{int(mm):02d}-{int(dd):02d}"
        n = f.name
        if n.startswith("brief-sunday-") or n.startswith("sunday-research-brief-"):
            kind = "Sunday Weekly"
        elif n.startswith("brief-saturday-"):
            kind = "Saturday"
        else:
            kind = "Daily"
        # Some weekend editions are named like dailies (13.06, 20.06): trust the calendar.
        wd = date.fromisoformat(iso).weekday()
        if wd == 5:
            kind = "Saturday"
        elif wd == 6:
            kind = "Sunday Weekly"
        text = ensure_title_lang(read(f), f"{kind} brief, {human(iso)} | Finaware")
        write(f"news/free/{iso}.html", text, f)

    paid = src / "Financial_News" / "Paid"
    for folder in sorted(p for p in paid.iterdir() if p.is_dir()):
        f = folder / f"report_{folder.name}.html"
        monday = week_monday(folder.name)
        write(f"news/paid/{monday}.html",
              ensure_title_lang(read(f), f"Weekly report, week of {human(monday)} | Finaware"), f)


# ---------------------------------------------------------------- Block 2
BAROMETER_TOGGLE = """      <div class="toggle" id="themeToggle">
        <button data-theme="light">White</button>
        <button data-theme="dark">Dark</button>
      </div>
"""
BAROMETER_THEME_JS = """function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t);
  document.querySelectorAll('#themeToggle button').forEach(b=>b.classList.toggle('active', b.dataset.theme===t));
  try{ localStorage.setItem('financialBarometerTheme', t); }catch(e){}
}
document.getElementById('themeToggle').addEventListener('click', e=>{
  const b = e.target.closest('button'); if(b) applyTheme(b.dataset.theme);
});
let savedTheme = 'dark';
try{ savedTheme = localStorage.getItem('financialBarometerTheme') || 'dark'; }catch(e){}
applyTheme(savedTheme);
"""
SITE_THEME_JS = """/* Finaware: the theme follows the site's own light/dark switch (key "finaware-theme").
   Inside the Market Overview iframe the storage event carries the change across. */
function applyTheme(t){ document.documentElement.setAttribute('data-theme', t === 'light' ? 'light' : 'dark'); }
function siteTheme(){ try{ return localStorage.getItem('finaware-theme') || 'dark'; }catch(e){ return 'dark'; } }
applyTheme(siteTheme());
window.addEventListener('storage', e=>{ if(e.key === 'finaware-theme') applyTheme(siteTheme()); });
"""


def site_theme(text: str) -> str:
    """Drop the barometer's own White/Dark toggle; follow the site-wide switch."""
    assert BAROMETER_TOGGLE in text and BAROMETER_THEME_JS in text, "barometer theme code changed upstream"
    return text.replace(BAROMETER_TOGGLE, "").replace(BAROMETER_THEME_JS, SITE_THEME_JS)


def import_market(src: Path):
    f = src / "Financial_Barometer" / "Financial_Barometer.html"
    write("market/barometer.html",
          site_theme(ensure_title_lang(read(f), "Market's Barometer | Finaware")), f)
    for f in sorted((src / "Sectoral_Reports").glob("*/Weekly_Sector_Report_*.html")):
        start = re.search(r"Report_(\d{4}-\d{2}-\d{2})_to_", f.name).group(1)
        text = read(f)
        # Some print exports omit the optional html/head/body tags.
        if not re.search(r"<body\b", text, re.I):
            text = re.sub(r"(?i)<!doctype html>", "", text, count=1)
            text = '<!doctype html><html lang="en"><head>' + text.replace(
                "</style>", "</style></head><body>", 1) + "</body></html>"
            text = text.replace("section:first-child h1", "section:first-of-type h1")
        write(f"market/sectors/{start}.html",
              ensure_title_lang(text, f"Sector report, week of {human(start)} | Finaware"), f)
    for f in sorted((src / "Financial_News" / "COT").glob("*/*.html")):
        # Some folders start on the Tuesday of the CFTC snapshot.
        first = date.fromisoformat(week_monday(f.parent.name))
        monday = (first - timedelta(days=first.weekday())).isoformat()
        write(f"market/cot/{monday}.html",
              ensure_title_lang(read(f), f"COT positioning, week of {human(monday)} | Finaware"), f)


# ---------------------------------------------------------------- Block 3
LIT = "Financial_Literacy"
CHAPTERS = [
    # folder, source dir, lesson, simulator, lesson link fixes
    ("01-foundation", "Post 0", "Family_Budget_Learning_Path_Refocused.html",
     "family_budget_planner.html", [('href="family_budget_planner_v3.html"', 'href="simulator.html"')]),
    ("02-discipline", "Post 1-2. Intro",
     "Investing_Discipline_and_Inflation_Gap_Learning_Path_Refocused_IPI_Link.html",
     "investment-accumulation-simulator.html",
     [('href="investment-accumulation-simulator_v1.html"', 'href="simulator.html"')]),
    ("03-identity", "Post 3 -14", "Seven_Investing_Principles_Learning_Path_Refocused.html",
     "investor_profile_simulator.html", [('href="investor_profile_simulator.html"', 'href="simulator.html"')]),
    ("04-asset-rules", "Post 15", "Valuable_Assets_Learning_Path_Refocused.html",
     "asset-diagnostic-simulator.html",
     [('href="asset-diagnostic-simulator-post-transfer.html"', 'href="simulator.html"')]),
    ("05-never-do", "Post 16-23", "Seven_Ways_to_Lose_Money_Learning_Path_Refocused.html",
     "Seven_Ways_Learning_Simulator.html",
     [('href="Seven_Ways_Learning_Simulator.html"', 'href="simulator.html"')]),
    ("06-crash-protocol", "Post 24 - 31", "How_to_Fall_Right_Learning_Path_Refocused.html",
     "How_to_Fall_Right_Simulator.html",
     [('href="How_to_Fall_Right_Simulator.html"', 'href="simulator.html"')]),
    ("07-emotional-guardrails", "Post 32-38",
     "Chapter_9_Emotional_Investor_Learning_Path_Refocused.html", "emotional_investor_simulator.html",
     [('href="emotional-investor-profile-simulator.html"', 'href="simulator.html"')]),
    ("08-portfolio", "Post 39-50", "Volatility_12_Posts_Learning_Path.html", None, []),
    ("09-declaration", "Posts 51-54/Appendix_A", "Posts_Appendix_A.html", "Simulator_Appendix_A.html", []),
    ("10-constitution", "Posts 51-54/Appendix_B", "Posts_Appendix_B.html", "Simulator_Appendix_B.html", []),
]

RULEBOOK_PATHS = {
    "../Post%200/Simulator%20%230/family_budget_planner_v3.html": "01-foundation/simulator.html",
    "../Post%201-2.%20Intro/Simulator%20%231/investment-accumulation-simulator_v1.1.html": "02-discipline/simulator.html",
    "../Post%203%20-14/Simulator/investor_profile_simulator.html": "03-identity/simulator.html",
    "../Post%2015/Simulator/asset-diagnostic-simulator.html": "04-asset-rules/simulator.html",
    "../Post%2016-23/Simulator/Seven_Ways_Learning_Simulator.html": "05-never-do/simulator.html",
    "../Post%2024%20-%2031/Simulator/How_to_Fall_Right_Simulator.html": "06-crash-protocol/simulator.html",
    "../Post%2032-38/Simulation/emotional_investor_simulator.html": "07-emotional-guardrails/simulator.html",
    "../Post%2039-50/Sample_Simulator/Volatility_12_Posts_Learning_Path.html": "08-portfolio/lesson.html",
    "../Posts%2051-54/Appendix_A/Simulator/Simulator_Appendix_A.html": "09-declaration/simulator.html",
}


def import_literacy(src: Path):
    base = src / LIT
    for folder, sdir, lesson, sim, fixes in CHAPTERS:
        f = base / sdir / lesson
        text = replace_all(read(f), fixes, f"{folder}/lesson") if fixes else read(f)
        write(f"literacy/{folder}/lesson.html",
              ensure_title_lang(text, f"Financial Literacy lesson | Finaware"), f)
        if sim:
            f = base / sdir / sim
            text = read(f)
            if folder == "04-asset-rules":
                text = replace_all(text, [('href="../../My_Money_Rulebook/My_Money_Rulebook.html"',
                                           'href="../rulebook.html"')], "04 simulator")
            write(f"literacy/{folder}/simulator.html",
                  ensure_title_lang(text, f"Financial Literacy simulator | Finaware"), f)

    f = base / "Final_Simulator" / "My_Money_Rulebook.html"
    text = replace_all(read(f), [(f"path:'{o}'", f"path:'{n}'") for o, n in RULEBOOK_PATHS.items()],
                       "rulebook")
    # "Read lesson" link next to each chapter in the Journey Map (§6.4.4).
    text = replace_all(text, [(
        "Start this simulator →</a></div>'",
        "Start this simulator →</a>'+(/lesson\\.html$/.test(s.path)?'':' <a href=\"'"
        "+s.path.replace(/[^/]+$/,'lesson.html')+'\" style=\"color:var(--accent2);font-weight:700;"
        "text-decoration:none;margin-left:10px\">Read lesson</a>')+'</div>'")], "rulebook lesson link")
    write("literacy/rulebook.html", ensure_title_lang(text, "My Money Rulebook | Finaware"), f)


# ---------------------------------------------------------------- Block 4
ASSETS = [("Stocks", "stocks"), ("Bonds", "bonds"), ("ETFs", "etfs"), ("Options", "options"),
          ("Futures", "futures"), ("Crypto", "crypto"), ("Real Estate", "real-estate")]


def import_learn(src: Path):
    for name, slug in ASSETS:
        d = src / "Learning_Hub" / name
        f = d / f"{slug}.html"
        text = replace_all(read(f), [(f'href="{slug}-simulator.html"', 'href="simulator.html"')], slug)
        write(f"learn/{slug}/index.html", ensure_title_lang(text, f"{name} lessons | Finaware"), f)
        f = d / f"{slug}-simulator.html"
        write(f"learn/{slug}/simulator.html",
              ensure_title_lang(read(f), f"{name} simulator | Finaware"), f)


# ---------------------------------------------------------------- Block 5
LABEL = {"full-analysis": "Full Company Analysis", "fair-price": "Fair Price Valuation",
         "12-questions": "12 Questions Deep Analysis"}


def import_companies(src: Path):
    base = src / "Company_Analysis"
    for folder in sorted(p for p in base.iterdir() if p.is_dir()):
        t = folder.name
        # The UX edition supersedes the plain report where both exist.
        full = list(folder.glob("Company_Analysis*/*_Full_Company_Analysis_UX.html"))
        if not full:
            full = list(folder.glob("Company_Analysis*/*_Full_Company_Analysis.html"))
        if t == "3M":
            full = [folder / "Company_Analysis_3M/06_Company_Analysis_Report.html"]
        fair = list(folder.glob("Fair_Price_Analysis*/05_Final_Valuation_Report.html"))
        deep = [f for f in folder.glob("*Deep_Analysis*/*.html")
                if f.name.startswith((f"{t}_12_Questions_", f"{t}_Deep_Audit_"))]
        if len(full) != 1 or len(fair) != 1 or len(deep) > 1:
            raise ValueError(f"Check the final reports in {folder}: {full}, {fair}, {deep}")
        for kind, files in (("full-analysis", full), ("fair-price", fair), ("12-questions", deep)):
            if not files:
                continue
            f = files[0]
            text = ensure_title_lang(read(f), f"{t}: {LABEL[kind]} | Finaware")
            write(f"companies/{t.lower()}/{kind}.html", fix_company_links(text, t, kind), f)


SEC = {
    "../10-K/2026_10-k.html": "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=NVDA&type=10-K",
    "../10-Q/2027_Q2_10-q.html": "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=NVDA&type=10-Q",
}


def fix_company_links(text: str, ticker: str, kind: str) -> str:
    """Rewrite local links that point outside the published pages."""
    def target(url):
        if re.match(r"(https?:|mailto:|data:|javascript:|#)", url) or url == "":
            return url
        if url in SEC:
            return SEC[url]
        if url.endswith((".md", ".json")) and "Final_Valuation_Report" not in url:
            return None
        if "Final_Valuation_Report" in url or "Fair_Price" in url:
            return "fair-price.html"
        if "12_Questions" in url or "Deep_Audit" in url:
            return "12-questions.html"
        if "Full_Company_Analysis" in url:
            return "full-analysis.html"
        return None  # unresolvable: drop the link, keep the text

    out = []
    pos = 0
    for m in re.finditer(r"<a\b[^>]*?\bhref=([\"'])(.*?)\1[^>]*>(.*?)</a>", text, re.S):
        new = target(m.group(2))
        out.append(text[pos:m.start()])
        if new is None:
            out.append(m.group(3))  # unwrap
        else:
            whole, i, j = m.group(0), m.start(2) - m.start(), m.end(2) - m.start()
            out.append(whole[:i] + new + whole[j:])
        pos = m.end()
    out.append(text[pos:])
    text = "".join(out)
    # file:// and absolute local paths left in plain text/attributes
    text = re.sub(r"file://[^\s\"'<>)]+", "", text)
    text = re.sub(r"/Users/[^\s\"'<>)]+", "", text)
    return text


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1]).resolve()
    import_news(src)
    import_market(src)
    import_literacy(src)
    import_learn(src)
    import_companies(src)
    for rel, (_, text) in pending.items():
        out = SITE / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8")
    (SITE / "tools" / "source_map.txt").write_text(
        "\n".join(f"{rel}\t{s.relative_to(src)}" for rel, (s, _) in pending.items()) + "\n", encoding="utf-8")
    print(f"Copied {len(pending)} pages.")
    for w in warnings:
        print("WARNING:", w)


if __name__ == "__main__":
    main()
