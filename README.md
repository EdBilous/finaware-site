# Finaware — website

Static site for GitHub Pages: plain HTML, one CSS file, two small JS files, no build step to view it.

```
index.html, 404.html          Home and "not found"
assets/css/site.css           styles for Home and the section pages
assets/js/chrome.js           shared header, breadcrumbs, footer, "Save my rule" panel (on every page)
assets/js/site.js             renders the section pages from data/*.json
data/*.json                   manifests (generated, see below)
data/companies-meta.json      company names and sectors (edit by hand)
data/labels.json              badges such as "Partial" on COT weeks (edit by hand)
news/ market/ literacy/ learn/ companies/ about/
tools/                        scripts, not linked from the site
```

## Preview locally

The section pages load JSON, so open the site through a local server, not by double-clicking:

```bash
python3 -m http.server 8000
```

Then go to http://localhost:8000.

## Adding new content

1. Save the report under its new name:
   - Daily, Saturday or Sunday brief: `news/free/YYYY-MM-DD.html`. Give it a `<title>` such as `Finaware — Daily — 15 December 2026` so the card shows the right type (`Daily`, `Saturday` or `Sunday Weekly`).
   - New week (dated by its Monday): `news/paid/<Monday>.html`, `market/sectors/<Monday>.html`, `market/cot/<Monday>.html`.
   - New company: `companies/<ticker>/full-analysis.html`, `fair-price.html` and, when there is one, `12-questions.html`. Add its name and sector to `data/companies-meta.json`.
2. Rebuild the manifests, header links, sitemap and the company hub pages:
   ```bash
   python3 tools/build_manifests.py
   ```
3. Check that no link is broken:
   ```bash
   python3 tools/check_links.py
   ```
4. Commit and push. GitHub Pages republishes in a minute or two.

The card summaries come from each report automatically. To write one by hand, edit `summary` in the JSON file and add `"summary_locked": true` to that entry; the script then keeps your text.

## Publishing on GitHub Pages

1. Create a public repository, for example `finaware-site`, and push this folder to its `main` branch.
2. In the repository: Settings → Pages → Source "Deploy from a branch" → `main`, `/ (root)` → Save.
3. Set `BASE_URL` at the top of `tools/build_manifests.py` to the site address and run the script once more (it is used in `sitemap.xml` and the social preview image).
4. Optional: add a custom domain under Settings → Pages and tick "Enforce HTTPS".

## Re-importing from the original content folder

`tools/import_source.py` copied the reports from the original `Finaware/` folder (renaming files and fixing the old links). It is only needed again if that folder changes:

```bash
python3 tools/import_source.py ../Finaware
python3 tools/build_manifests.py
```

## Still to fill in (owner)

- `about/index.html`: mission, bio and photo (`assets/img/author.jpg`), marked `TODO(owner)`. The contact email is in About and in the footer (`assets/js/chrome.js`).
- `BASE_URL` in `tools/build_manifests.py`.
- Company sectors in `data/companies-meta.json` were filled in by hand; check BMNR and CIFR ("Digital Assets") and AVEX.
