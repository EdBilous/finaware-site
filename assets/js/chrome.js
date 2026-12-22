/* Finaware shared header & footer.
   Injected into every page by tools/build_manifests.py right after <body> as
     <script src="<root>assets/js/chrome.js" data-root="<root>" data-ctx="{...}"></script>
   so the header is in place before the first paint (no jump); the footer is
   added once the page has been parsed.
   It renders inside shadow roots, so report pages keep their own styles and
   the header looks the same everywhere. */
(function () {
  "use strict";
  var me = document.currentScript;
  if (!me || window.__fwChrome) return;
  var html = document.documentElement;
  var sheet = document.querySelector("link[data-fw-doc]");
  var format = sheet && sheet.dataset.fwDoc;
  if (format) html.dataset.fwDoc = format;
  /* fonts are document-wide, so one <link> serves the shadow roots too */
  if (!document.querySelector("link[data-fw-fonts]")) {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.setAttribute("data-fw-fonts", "");
    l.href = "https://fonts.googleapis.com/css2?family=Figtree:wght@700&display=swap";
    document.head && document.head.appendChild(l);
  }
  // Sensor rows are regenerated when the horizon or filter changes.
  // Read labels from the table so the compact layout follows the active report.
  if (format === "native") document.addEventListener("DOMContentLoaded", function () {
    var rows = document.getElementById("sensorTbody");
    if (!rows) return;
    var labels = Array.from(rows.closest("table").tHead.rows[0].cells, function (cell) { return cell.textContent; });
    function labelRows() {
      rows.querySelectorAll("tr:not(.class-header)").forEach(function (row) {
        Array.from(row.cells).forEach(function (cell, index) { cell.dataset.label = labels[index]; });
      });
    }
    labelRows();
    new MutationObserver(labelRows).observe(rows, {childList:true});
  });
  /* inside an embed (the Barometer on Market Overview) the parent page already has the header */
  try { if (window.top !== window.self) return; } catch (e) { return; }
  window.__fwChrome = true;

  var ROOT = me.getAttribute("data-root") || "";
  var ctx = {};
  try { ctx = JSON.parse(me.getAttribute("data-ctx") || "{}"); } catch (e) { ctx = {}; }
  // Local demo only. Static reports remain accessible in the downloaded HTML.
  var demoKey = "finaware-demo-access";
  function accessMode() {
    try { return localStorage.getItem(demoKey) === "premium" ? "premium" : "free"; }
    catch (_) { return "free"; }
  }
  var access = html.dataset.access = accessMode();
  function setAccess(value) {
    try { localStorage.setItem(demoKey, value); }
    catch (_) { alert("Enable local storage to switch demo access."); return; }
    location.reload();
  }
  function syncAccess() { if (accessMode() !== access) location.reload(); }
  window.addEventListener("pageshow", syncAccess);
  window.addEventListener("storage", syncAccess);
  window.fwDemo = { setAccess: setAccess };
  if (format === "weekly" && access === "free") {
    var mask = document.createElement("style");
    mask.textContent = "html[data-access=free] body > :not([data-fw]){display:none!important}";
    document.head.appendChild(mask);
  }
  var NAV = [
    ["news", "Financial News"], ["market", "Market Overview"], ["literacy", "Financial Literacy"],
    ["learn", "Learning Hub"], ["companies", "Company Analysis"], ["about", "About Us"]
  ];
  var ACCENT = { news: "#ff5c9e", market: "#ff8a3d", literacy: "#1fc7b6", learn: "#a184ff",
                 companies: "#ffc94d", about: "#f3ebdd", home: "#f3ebdd" };
  var LIGHT_ACCENT = { news: "#a91951", market: "#984010", literacy: "#04695f", learn: "#6336af",
                       companies: "#855100", about: "#195e9f", home: "#205cb3" };
  var accent = ACCENT[ctx.section] || ACCENT.home;
  var THEME_KEY = "finaware-theme";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Prefetch a page when the pointer rests on its link. */
  if (document.head && HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    var sr = document.createElement("script");
    sr.type = "speculationrules";
    sr.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" },
      { not: { href_matches: "*.json" } }] }, eagerness: "moderate" }] });
    document.head.appendChild(sr);
  }

  function storedTheme() {
    try { return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"; }
    catch (e) { return html.dataset.theme === "light" ? "light" : "dark"; }
  }

  function applyTheme(theme) {
    html.dataset.theme = theme;
    // Weekly reports use three conventions across editions.
    if (format === "weekly") html.classList.toggle("dark", theme === "dark");
    if (format === "weekly" || format === "cot") document.body.classList.toggle("dark", theme === "dark");
    document.querySelectorAll("iframe.sim-frame[srcdoc]").forEach(themeSimulator);
  }

  function themeSimulator(frame) {
    var doc = frame.contentDocument;
    if (!doc || !doc.head || !sheet) return;
    if (!doc.querySelector("link[data-fw-doc]")) {
      var link = sheet.cloneNode();
      link.href = sheet.href;
      doc.head.appendChild(link);
      var fonts = document.querySelector("link[data-fw-fonts]");
      if (fonts) doc.head.appendChild(fonts.cloneNode());
    }
    doc.documentElement.dataset.fwDoc = "lesson";
    doc.documentElement.dataset.embedded = "";
    doc.documentElement.dataset.theme = html.dataset.theme;
  }

  applyTheme(storedTheme());
  document.addEventListener("load", function (event) {
    if (event.target.matches && event.target.matches("iframe.sim-frame[srcdoc]")) themeSimulator(event.target);
  }, true);
  window.addEventListener("storage", function (event) {
    if (event.key === THEME_KEY || event.key === null) applyTheme(storedTheme());
  });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) applyTheme(storedTheme());
  });

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function href(p) { return ROOT + p; }

  var BASE_CSS =
    ":host{all:initial;display:block;width:100%;flex:0 0 100%;max-width:none;" +
    "font:400 16px/1.5 system-ui,sans-serif;color:var(--text);--a:" + accent + ";" +
    "--base:var(--fw-page);--subtle:var(--fw-panel);--control:var(--fw-panel);--line:var(--fw-line);--text:var(--fw-heading);--muted:#c0cad6;--inverse:#101722;--teal:#36e3ce}" +
    ":host([data-light]){--control:#f8fafc;--muted:var(--fw-copy);" +
    "--inverse:#fff;--teal:#04695f;--a:" + (LIGHT_ACCENT[ctx.section] || LIGHT_ACCENT.home) + "}" +
    "*{box-sizing:border-box}a{color:inherit}" +
    ":focus-visible{outline:3px solid var(--a);outline-offset:2px;border-radius:4px}" +
    ".in{width:min(1440px,100% - 6rem);margin-inline:auto}" +
    "@media(max-width:1040px){.in{width:calc(100% - 3rem)}}" +
    "@media(max-width:620px){.in{width:calc(100% - 2.25rem)}}";

  /* ------------------------------------------------------------ header */
  var top = document.createElement("div");
  top.setAttribute("data-fw", "header");
  top.style.cssText = "display:block;width:100%;order:-9999;position:relative;z-index:2147483000;margin:0";
  var tsr = top.attachShadow({ mode: "open" });

  var navHtml = NAV.map(function (n) {
    var cur = n[0] === ctx.section;
    return '<a href="' + href(n[0] + "/index.html") + '" style="--c:' + ACCENT[n[0]] + ';--light-c:' + LIGHT_ACCENT[n[0]] + '"' + (cur ? ' aria-current="page"' : "") + ">" + n[1] + "</a>";
  }).join("");

  var isPreview = format === "weekly" && access === "free";
  var crumbs = (ctx.crumbs || []).filter(function(c) {
    return c[1] !== "news/index.html#free";
  }).map(function (c, i, all) {
    if (c[1] === "news/index.html#paid") c = ["Premium Research", "news/index.html?type=paid"];

    var last = i === all.length - 1;
    var inner = c[1] && !last ? '<a href="' + href(c[1]) + '">' + esc(c[0]) + "</a>" : '<span aria-current="' + (last ? "page" : "false") + '">' + esc(c[0]) + "</span>";
    return "<li>" + inner + "</li>";
  }).join("");

  var links = (ctx.top || []).map(function (l) {
    if (l[1].startsWith("news/paid/")) l = [access === "premium" ? "Premium Research" : "Preview Premium Research", l[1]];
    return '<a class="ctx" href="' + href(l[1]) + '">' + esc(l[0]) + "</a>";
  }).join("");

  var sub = (ctx.subnav || []).length ? '<nav class="sub" aria-label="Analyses for this company">' + ctx.subnav.map(function (s) {
    return '<a href="' + href(s[1]) + '"' + (s[2] ? ' aria-current="page"' : "") + ">" + esc(s[0]) + "</a>";
  }).join("") + "</nav>" : "";

  var magnifier = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>';
  var searchButton = '<button class="find" type="button" aria-label="Search" aria-haspopup="dialog" title="Search ( / or Ctrl/⌘ + K )">' +
    magnifier + '<span>Search</span><kbd>/</kbd></button>';
  var toggle = '<button class="theme" type="button">' +
    '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>' +
    '<path class="moon" d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/></svg></button>';

  tsr.innerHTML = "<style>" + BASE_CSS +
    "@media(max-width:620px){.bar .row{min-height:62px}}" +
    ".bar{background:var(--base);position:relative;border-bottom:1px solid var(--line)}" +
    ".row{display:flex;align-items:center;gap:.8rem;min-height:74px}" +
    ".logo{display:flex;align-items:center;gap:9px;text-decoration:none;color:var(--text);font:700 24px/1 Figtree,system-ui,sans-serif;letter-spacing:-.02em}" +
    ".logo img{width:36px;height:36px}.logo:hover{color:var(--text)}" +
    "@media(max-width:400px){.row{gap:6px}.logo{font-size:20px;gap:5px}.logo img{width:30px}}" +
    "nav.main{display:flex;gap:.15rem;margin-left:auto;flex-wrap:nowrap}" +
    "nav.main a{padding:.6rem .65rem;text-decoration:none;color:var(--muted);font-weight:500;font-size:16px;position:relative;white-space:nowrap}" +
    "@media(min-width:1121px) and (max-width:1220px){nav.main a{padding-inline:.32rem;font-size:15px}}" +
    "nav.main a:hover,nav.main a[aria-current]{color:var(--text)}" +
    "@media(min-width:1121px){nav.main a::after{content:'';position:absolute;inset:auto .65rem 0;height:2px;background:var(--c);transform:scaleX(0)}" +
    "nav.main a:hover::after,nav.main a[aria-current]::after{transform:scaleX(1)}}" +
    "@media(prefers-reduced-motion:no-preference){nav.main a::after{transition:transform .2s}}" +
    ".find,.theme,.burger{flex:none;width:44px;height:44px;border-radius:13px;border:1px solid var(--line);background:var(--control);color:var(--text);cursor:pointer;display:grid;place-items:center}" +
    ".find{display:flex;align-items:center;justify-content:center;gap:8px;font:500 16px/1.5 system-ui,sans-serif}" +
    "kbd{font:600 12px/1 monospace;border:1px solid var(--line);border-radius:5px;padding:3px 6px}" +
    "@media(min-width:1280px){.find{width:auto;padding:0 12px}}" +
    "@media(max-width:1279px){.find span,.find kbd{display:none}}" +
    ".find:hover,.theme:hover,.burger:hover{border-color:var(--text)}" +
    ":host([data-light]) nav.main a{--c:var(--light-c) !important}" +
    ":host([data-light]) .sun,:host(:not([data-light])) .moon{display:none}" +
    "@media(min-width:1350px){nav.main{gap:.4rem}}" +
    "@media(min-width:1700px){nav.main{gap:.75rem}.row{min-height:82px}}" +
    ".burger{display:none;margin-left:auto}.burger span,.burger span::before,.burger span::after{display:block;width:18px;height:2px;background:currentColor;position:relative;content:''}" +
    ".burger span::before{position:absolute;top:-6px}.burger span::after{position:absolute;top:6px}" +
    ".crumbs{background:var(--subtle);color:var(--muted);font-size:14px;border-bottom:1px solid var(--line)}" +
    ".crumbs .in{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.4rem;padding:.6rem 0}" +
    "ol{list-style:none;display:flex;flex-wrap:wrap;margin:0;padding:0;gap:.2rem}" +
    "ol li+li::before{content:'/';margin:0 .5rem;color:var(--muted)}" +
    "ol a{color:var(--muted)}ol a:hover{color:var(--text)}" +
    "ol [aria-current=page]{color:var(--text);font-weight:600}" +
    ".ctxs{display:flex;flex-wrap:wrap;gap:.3rem 1.2rem;margin-left:auto}" +
    ".ctx{color:var(--text);font-weight:700;text-decoration:underline;text-decoration-color:var(--a);text-decoration-thickness:2px;text-underline-offset:.2em}" +
    ".ctx:hover{color:var(--a)}" +
    (["news","market"].includes(ctx.section) ?
      ".crumbs .in{gap:10px 24px}.crumbs ol a{text-decoration:none}.crumbs ol a:hover{text-decoration:underline}" +
      ".ctxs{align-items:center;gap:14px}.ctx{font-weight:550;color:var(--fw-link);text-decoration:none}.ctx:hover{text-decoration:underline}" +
      "@media(max-width:620px){.crumbs .in{gap:6px;display:grid;grid-template-columns:1fr auto}.crumbs label span{display:none}.crumbs label{grid-column:2;grid-row:1}.crumbs nav{grid-column:1;grid-row:1}.crumbs .ctxs{grid-column:1/-1}.crumbs li:not(:nth-child(2)){display:none}.crumbs ol:has(li:nth-child(2):last-child) li:first-child{display:list-item}.crumbs ol:has(li:nth-child(2):last-child) li:last-child{display:none}.crumbs ol li+li::before{content:'←';margin:0 6px 0 0}.crumbs ol li:last-child::before{content:none}.crumbs .ctxs a{font-size:13px}}" +
      ".ctxs + label{margin-left:0!important}.ctxs{margin-left:auto}@media(max-width:900px){.crumbs nav{max-width:100%}.ctxs{margin-left:0}.ctxs + label{margin-left:auto!important}}" : "") +
    ".sub{display:inline-flex;border:2px solid var(--line);border-radius:8px;overflow:hidden}" +
    ".sub a{padding:.3rem .8rem;text-decoration:none;color:var(--muted);font-weight:600;font-size:13.5px;border-right:2px solid var(--line)}" +
    ".sub a:last-child{border-right:0}.sub a:hover{color:var(--text)}" +
    ".sub a[aria-current]{background:var(--a);color:var(--inverse)}" +
    "@media (max-width:1120px){.burger{display:grid}nav.main{display:none;position:absolute;left:0;right:0;top:100%;flex-direction:column;background:var(--base);padding:.5rem 1rem 1rem;border-bottom:2px solid var(--line);z-index:5}" +
    ".open nav.main{display:flex}nav.main a{padding:.8rem .4rem;font-size:16px;border-bottom:0;border-left:4px solid transparent}" +
    "nav.main a[aria-current],nav.main a:hover{border-left-color:var(--c)}.ctxs{margin-left:0}}" +
    ".skip{position:absolute;left:1rem;top:-100px;z-index:10;padding:.6rem 1rem;background:var(--text);color:var(--inverse);font-weight:700;border-radius:3px}" +
    ".skip:focus{top:.6rem}" +
    "@media print{:host{display:none}}" +
    "</style>" +
    '<a class="skip" href="#">Skip to content</a>' +
    '<header class="bar"><div class="in row">' +
    '<a class="logo" href="' + href("index.html") + '" aria-label="Finaware home"><img alt="" src="' + href("assets/img/favicon.svg") + '">Finaware</a>' +
    '<button class="burger" type="button" aria-expanded="false" aria-controls="fw-nav" aria-label="Menu"><span></span></button>' +
    '<nav class="main" id="fw-nav" aria-label="Main">' + navHtml + "</nav>" + searchButton + toggle +
    "</div></header>" +
    (crumbs || links || sub ? '<div class="crumbs"><div class="in">' +
      (crumbs ? '<nav aria-label="Breadcrumb"><ol>' + crumbs + "</ol></nav>" : "") + sub +
      (links ? '<div class="ctxs">' + links + "</div>" : "") + "</div></div>" : "");

  if (ctx.section === "news" || ctx.section === "market") {
    var demoLabel = document.createElement("label");
    demoLabel.style.cssText = "display:flex;align-items:center;gap:8px;margin-left:auto;font-size:14px;color:var(--muted)";
    demoLabel.innerHTML = '<span>Demo access</span><select aria-label="Demo access" style="font:inherit;font-weight:600;background:var(--base);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:7px 10px"><option value="free">Free</option><option value="premium">Premium</option></select>';
    var demoSelect = demoLabel.querySelector("select");
    demoSelect.value = access;
    demoSelect.onchange = function () { setAccess(demoSelect.value); };
    tsr.querySelector(".crumbs .in").appendChild(demoLabel);
  }
  if (isPreview) {
    // Let short previews fill the viewport without pushing the footer off-screen.
    mask.textContent += "html[data-fw-doc][data-theme][data-access=free] body{min-height:100dvh;display:flex;flex-direction:column;background:var(--fw-page);margin:0}"+
      "body > [data-fw=header],body > [data-fw=footer]{flex:none!important}body > [data-fw=edition]{flex:1 0 auto}";
  }
  var bar = tsr.querySelector(".bar");
  var burger = tsr.querySelector(".burger");
  function setMenu(open) {
    bar.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
  }
  burger.addEventListener("click", function () { setMenu(!bar.classList.contains("open")); });
  /* the mobile menu closes on Escape, on a tap outside it, and when a link is chosen */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && bar.classList.contains("open")) { setMenu(false); burger.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (bar.classList.contains("open") && e.composedPath().indexOf(top) < 0) setMenu(false);
  });
  tsr.querySelector("nav.main").addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  tsr.querySelector(".skip").addEventListener("click", function (e) {
    e.preventDefault();
    var t = document.querySelector("main, [role=main], h1") || foot;
    if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
    t.focus();
    t.scrollIntoView();
  });
  var tbtn = tsr.querySelector(".theme");
  tbtn.addEventListener("click", function () {
    var next = html.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    document.dispatchEvent(new CustomEvent("fw:theme", { detail: next }));
  });

  /* Search lives in the same shadow root as the header, including on reports. */
  var dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Search Finaware");
  dialog.innerHTML = `
    <style>
      dialog{--bg:var(--fw-panel);--fg:var(--fw-heading);--dim:var(--fw-muted);--active:#26354b;--accent:var(--teal);
        background:var(--bg);color:var(--fg);width:min(660px,94vw);margin:8vh auto auto;padding:0;overflow:hidden;
        border:1px solid var(--line);border-radius:18px;box-shadow:0 22px 100px #03061d88}
      :host([data-light]) dialog{--bg:var(--fw-page);--active:#edf3fa}
      dialog::backdrop{background:#030621a8;backdrop-filter:blur(5px)}
      dialog[open]{display:flex;flex-direction:column;max-height:82vh;max-height:82dvh}
      .query{display:flex;align-items:center;gap:12px;padding:10px 14px;border-bottom:1px solid var(--line)}
      .query svg{color:var(--accent)}
      .query input{flex:1;min-width:0;background:none;color:inherit;font:inherit;font-size:17px;border:none;outline:0}
      .query input::placeholder{color:var(--dim)}
      .query:focus-within{border-color:var(--accent)}
      .query button{display:grid;place-items:center;cursor:pointer;width:44px;height:44px;border:0;border-radius:12px;
        background:var(--active);color:inherit;font-size:22px}
      .query button:focus-visible{outline-color:var(--accent)}
      .results{list-style:none;padding:6px;margin:0;overflow:auto;overscroll-behavior:contain}
      .results:empty,.status:empty{display:none}
      .results li{cursor:pointer;display:flex;align-items:center;gap:12px;border-radius:10px;padding:10px 14px}
      .results [aria-selected=true]{background:var(--active);box-shadow:inset 3px 0 var(--accent)}
      .results strong{flex:1;overflow-wrap:anywhere;font-weight:600}
      .results small{color:var(--dim);text-align:right;font-size:14px}
      .results time{display:block;color:var(--accent)}
      .status{padding:16px 20px;margin:0;color:var(--dim)}
      .help{border-top:1px solid var(--line);padding:14px 20px;font-size:14px;color:var(--dim)}
      .help kbd:not(:first-child){margin-left:12px}
      @media(max-width:560px){
        dialog{margin-top:3vh;max-height:90dvh}.results li{display:block}
        .results small{display:block;text-align:left}.results time{display:inline;margin-left:10px}.help{display:none}
        .query{gap:8px;padding:6px 10px}.query input{font-size:16px}
      }
    </style>
    <div class="query">${magnifier}
      <input type="text" role="combobox" aria-label="Search Finaware" aria-autocomplete="list" aria-expanded="true"
        aria-controls="fw-results" autocomplete="off" spellcheck="false" autofocus placeholder="Ticker, date or topic…">
      <button type="button" aria-label="Close search">×</button>
    </div>
    <p class="status" role="status"></p>
    <ul class="results" role="listbox" aria-label="Search results" id="fw-results"></ul>
    <div class="help"><kbd>↑ ↓</kbd> Select <kbd>Enter</kbd> Open <kbd>Esc</kbd> Close</div>`;
  tsr.appendChild(dialog);
  var query = dialog.querySelector("input");
  var list = dialog.querySelector(".results");
  var status = dialog.querySelector(".status");
  var findMatches, loading, matches = [], selected = 0;

  function openSearch() {
    setMenu(false);
    query.value = "";
    dialog.showModal();
    query.focus();
    if (findMatches) return renderMatches();
    status.textContent = "Loading search…";
    if (!loading) {
      loading = import("./search.js").then(function (module) {
        return module.buildSearch(ROOT, NAV);
      }).then(function (search) {
        findMatches = search;
        if (dialog.open) renderMatches();
      }).catch(function () {
        status.textContent = "Could not load search. Close and reopen to try again.";
        loading = null;
      });
    }
  }

  function renderMatches() {
    if (!findMatches) return;
    matches = findMatches(query.value);
    status.textContent = matches.length ? "" : "No matches. Try NVDA, COT or 12 Dec.";
    selected = 0;
    query.removeAttribute("aria-activedescendant");
    list.innerHTML = matches.map(function (item, i) {
      return '<li role="option" id="match-' + i + '" data-index="' + i + '" aria-selected="false"><strong>' +
        esc(item.title) + '</strong><small>' + esc(item.kind) +
        (item.date ? '<time datetime="' + esc(item.date) + '">' + esc(item.displayDate) + '</time>' : "") + '</small></li>';
    }).join("");
    list.scrollTop = 0;
    if (matches.length) selectMatch(0);
  }

  function selectMatch(index) {
    list.children[selected].setAttribute("aria-selected", "false");
    selected = (index + matches.length) % matches.length;
    var row = list.children[selected];
    row.setAttribute("aria-selected", "true");
    query.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView({block: "nearest"});
  }

  function openMatch(item) {
    if (!dialog.open) return;
    dialog.close();
    location.href = href(item.url);
  }

  tsr.querySelector(".find").addEventListener("click", openSearch);
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-fw-search]")) openSearch();
  });
  dialog.querySelector("button").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
  query.addEventListener("input", renderMatches);
  list.addEventListener("mousemove", function (e) {
    var row = e.target.closest("li");
    if (row && +row.dataset.index !== selected) selectMatch(+row.dataset.index);
  });
  list.addEventListener("click", function (e) {
    var row = e.target.closest("li");
    if (row) openMatch(matches[+row.dataset.index]);
  });
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.isComposing || e.altKey) return;
    var target = e.composedPath()[0];
    var shortcut = (e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K");
    if (dialog.open) {
      e.stopPropagation();
      if (shortcut || e.key === "Escape") { e.preventDefault(); dialog.close(); }
      else if (target === query && matches.length) {
        if (e.key === "Enter") { e.preventDefault(); openMatch(matches[selected]); }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          selectMatch(selected + (e.key === "ArrowDown" ? 1 : -1));
        }
      }
      return;
    }
    if (!shortcut && (e.key !== "/" || e.ctrlKey || e.metaKey ||
        target.isContentEditable || target.matches("input,textarea,select"))) return;
    e.preventDefault();
    if (!e.repeat) openSearch();
  }, true);

  /* ------------------------------------------------------------ footer */
  var foot = document.createElement("div");
  foot.setAttribute("data-fw", "footer");
  foot.style.cssText = "display:block;width:100%;order:9999;position:relative;z-index:2147483000;clear:both";
  var fsr = foot.attachShadow({ mode: "open" });

  var pn = (isPreview ? [] : ctx.bottom || []).map(function (b) {
    return '<a class="pn" href="' + href(b[1]) + '">' + esc(b[0]) + "</a>";
  }).join("");

  var rule = ctx.rule ? (
    '<section class="rule" aria-labelledby="fw-rule-h"><div class="in">' +
    '<h2 id="fw-rule-h">Save my rule to the Rulebook</h2>' +
    '<p class="lead">Write the rule this chapter taught you, in your own words. It is stored in this browser and collected in <a href="' + href("literacy/rulebook.html") + '">My Money Rulebook</a>.</p>' +
    '<label>Rule title<input name="t" maxlength="120"></label>' +
    '<label>My rule<textarea name="x" rows="5" placeholder="For example: I invest a fixed amount on the 1st of every month, before I spend on anything optional."></textarea></label>' +
    '<div class="acts"><button type="button" class="save">Save my rule</button>' +
    '<button type="button" class="use">Copy in my simulator result</button>' +
    '<a href="' + href("literacy/rulebook.html") + '">Open My Money Rulebook</a></div>' +
    '<p class="msg" role="status" aria-live="polite"></p></div></section>') : "";

  fsr.innerHTML = "<style>" + BASE_CSS +
    ".pns{background:var(--subtle);border-top:1px solid var(--line)}.pns .in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.8rem;padding:1.1rem 0}" +
    ".pn{color:var(--text);font-weight:700;text-decoration:underline;text-decoration-color:var(--a);text-decoration-thickness:2px;text-underline-offset:.2em}" +
    ".pn:hover{color:var(--a)}" +
    ".rule{background:var(--control);border-top:8px solid var(--teal);padding:2rem 0 2.2rem}" +
    ".rule h2{margin:0 0 .4rem;font:700 24px/1.2 Figtree,system-ui,sans-serif;color:var(--text)}" +
    ".rule .lead{margin:0 0 1rem;color:var(--muted);max-width:44rem}.rule .lead a{color:var(--teal)}" +
    "label{display:grid;gap:.3rem;margin:0 0 .9rem;font-weight:600;max-width:44rem}" +
    "input,textarea{font:inherit;color:var(--text);background:var(--subtle);border:2px solid var(--line);border-radius:3px;padding:.6rem .8rem;width:100%}" +
    "input:focus,textarea:focus{border-color:var(--teal);outline:none}" +
    ".acts{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}" +
    ".acts button{min-height:44px;padding:.5rem 1.1rem;border-radius:3px;font:inherit;font-weight:700;cursor:pointer;border:2px solid var(--teal)}" +
    ".save{background:var(--teal);color:var(--inverse)}.use{background:transparent;color:var(--text)}.acts a{color:var(--teal);font-weight:700;margin-left:.4rem}" +
    ".msg{min-height:1.5em;margin:.8rem 0 0;color:var(--teal);font-weight:600}" +
    "footer{background:var(--base);border-top:1px solid var(--line);color:var(--muted);font-size:15px}" +
    "footer .in{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;align-items:center;padding:1.4rem 0 1.8rem}" +
    "footer strong{color:var(--text);font:700 17px/1 Figtree,system-ui,sans-serif;letter-spacing:.04em}" +
    "footer a{color:var(--text)}footer .r{margin-left:auto}" +
    ".up{position:fixed;right:1.2rem;bottom:1.2rem;width:48px;height:48px;border-radius:50%;border:2px solid var(--line);" +
    "background:var(--control);color:var(--text);font:700 20px/1 Figtree,system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;" +
    "opacity:0;visibility:hidden;transition:opacity .2s,visibility .2s}" +
    ".up.on{opacity:1;visibility:visible}.up:hover{border-color:var(--a)}" +
    "@media (prefers-reduced-motion:reduce){.up{transition:none}}" +
    "@media print{:host{display:none}}" +
    "</style>" +
    '<button class="up" type="button" aria-label="Back to top" title="Back to top">↑</button>' +
    rule +
    (pn ? '<nav class="pns" aria-label="More in this section"><div class="in">' + pn + "</div></nav>" : "") +
    '<footer><div class="in"><strong>FINAWARE</strong><span>© ' + new Date().getFullYear() + " Finaware</span>" +
    "<span>Educational content, not financial advice.</span>" +
    '<a class="r" href="mailto:chuvardynskyi@yahoo.com">chuvardynskyi@yahoo.com</a>' +
    '<a href="' + href("about/index.html") + '">About Us</a></div></footer>';

  /* Rulebook panel: same storage shape as the chapter 4 simulator */
  if (ctx.rule) {
    var KEY = "mmr_rulebook_v1";
    var form = fsr.querySelector(".rule");
    var ti = form.querySelector("input"), tx = form.querySelector("textarea"), msg = form.querySelector(".msg");
    function load() {
      try { return JSON.parse(localStorage.getItem(KEY) || '{"sections":{}}'); } catch (e) { return { sections: {} }; }
    }
    var data = load();
    data.sections = data.sections || {};
    var cur = data.sections[ctx.rule.id];
    ti.value = cur && cur.title ? cur.title : ctx.rule.title;
    if (cur && cur.text) {
      tx.value = cur.text;
      msg.textContent = "Saved on " + new Date(cur.savedAt).toLocaleDateString() + ". Edit and save again to update it.";
    }
    form.querySelector(".save").addEventListener("click", function () {
      var text = tx.value.trim();
      if (!text) { msg.textContent = "Write your rule first, then save it."; tx.focus(); return; }
      var d = load();
      d.sections = d.sections || {};
      d.sections[ctx.rule.id] = { title: ti.value.trim() || ctx.rule.title, text: text,
                                  savedAt: new Date().toISOString(), raw: null };
      try {
        localStorage.setItem(KEY, JSON.stringify(d));
        msg.textContent = "Saved to your Rulebook.";
      } catch (e) {
        msg.textContent = "This browser blocked saving. Allow site storage and try again.";
      }
    });
    form.querySelector(".use").addEventListener("click", function () {
      var cands = document.querySelectorAll("[id*=result i],[class*=result i],[id*=summary i],[class*=summary i],[id*=profile i],[class*=verdict i]");
      var best = "";
      for (var i = 0; i < cands.length; i++) {
        var el = cands[i];
        if (!el.offsetParent) continue;
        var t = (el.innerText || "").replace(/\n{3,}/g, "\n\n").trim();
        if (t.length > best.length && t.length < 2500) best = t;
      }
      if (!best) { msg.textContent = "No result found yet. Finish the simulator above, then try again."; return; }
      tx.value = (tx.value.trim() ? tx.value.trim() + "\n\n" : "") + best.slice(0, 1500);
      msg.textContent = "Result copied in. Shorten it into a rule you will follow, then save.";
      tx.focus();
    });
  }

  /* back to top: shown on long pages once the reader is two screens down */
  var up = fsr.querySelector(".up"), ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      up.classList.toggle("on", window.scrollY > innerHeight * 2);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  up.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    var l = tsr.querySelector(".logo"); if (l) l.focus({ preventScroll: true });
  });

  function applyChromeTheme(theme) {
    var light = theme === "light";
    top.toggleAttribute("data-light", light);
    foot.toggleAttribute("data-light", light);
    var label = light ? "Switch to dark theme" : "Switch to light theme";
    tbtn.title = label;
    tbtn.setAttribute("aria-label", label);
  }
  applyChromeTheme(html.dataset.theme);
  // Some standalone reports set their own theme after the header loads.
  new MutationObserver(function () {
    applyChromeTheme(html.dataset.theme);
  }).observe(html, { attributes: true, attributeFilter: ["data-theme"] });

  function mountHeader() {
    var b = document.body;
    if (!b) return setTimeout(mountHeader, 10);
    // Older reports and lesson carousels use the body as a centered reading
    // column. Extend just the two shadow hosts to the document edges.
    var style = getComputedStyle(b);
    if (style.maxWidth !== "none") {
      var inset = style.paddingTop;
      top.style.marginTop = "-" + inset;
      top.style.marginBottom = inset;
      // Carousels reserve space below the footer for fixed lesson controls.
      if (!b.classList.contains("carousel")) {
        foot.style.marginTop = style.paddingBottom;
        foot.style.marginBottom = "-" + style.paddingBottom;
      }
      function fitBars() {
        var width = html.clientWidth;
        [top, foot].forEach(function (host) {
          host.style.width = width + "px";
          host.style.marginInline = "calc(50% - " + width / 2 + "px)";
        });
      }
      fitBars();
      if (window.ResizeObserver) new ResizeObserver(fitBars).observe(html);
      else window.addEventListener("resize", fitBars);
    }
    b.insertBefore(top, b.firstChild);
    if (["news","market"].includes(ctx.section) && /\/(free|paid|sectors|cot)\/\d{4}-\d{2}-\d{2}\.html$/.test(location.pathname)) {
      var reader = document.createElement("script");
      reader.src = ROOT + "assets/js/issues.js";
      document.head.appendChild(reader);
    }
  }
  // Imported charts paint rectangles and bars behind the text, independently
  // of the page theme. Measure in SVG coordinates, so resizing needs no redraw.
  function chartLabels() {
    if (!["brief", "weekly", "company", "sector"].includes(format)) return;
    var charts = document.querySelectorAll("svg:has(text)");
    if (!charts.length) return;
    function rgb(value) {
      return value.match(/[\d.]+/g).map(Number);
    }
    function luminance(color) {
      var linear = color.map(function (v) {
        v /= 255;
        return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
      });
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    }
    function contrast(a, b) { return (Math.max(a,b) + .05) / (Math.min(a,b) + .05); }
    var updates = [];
    charts.forEach(function (svg) {
      svg.querySelectorAll("[data-fw-ink]").forEach(function (t) { t.removeAttribute("data-fw-ink"); });
      svg.querySelectorAll("[data-fw-plate]").forEach(function (r) { r.remove(); });
    });
    charts.forEach(function (svg) {
      if (!svg.clientWidth) return;
      var parent = svg;
      while (parent && getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)") parent = parent.parentElement;
      var base = parent ? rgb(getComputedStyle(parent).backgroundColor) : [255,255,255];
      var shapes = [];
      function backdrop(point) {
        var result = base;
        shapes.forEach(function (shape) {
          var p = point.matrixTransform(shape.inverse);
          if (!shape.node.isPointInFill(p)) return;
          result = shape.color.map(function (v,i) { return shape.alpha*v + (1-shape.alpha)*result[i]; });
        });
        return luminance(result);
      }
      svg.querySelectorAll("rect,circle,ellipse,polygon,path,text").forEach(function (node) {
        if (node.closest("defs,clipPath,mask")) return;
        var style = getComputedStyle(node), matrix = node.getCTM();
        if (!matrix || !style.fill.startsWith("rgb") || style.display === "none") return;
        var color = rgb(style.fill), box = node.getBBox();
        if (node.localName !== "text") {
          if (box.height >= 8 && box.width >= 8) shapes.push({
            node: node, inverse: matrix.inverse(), color: color,
            alpha: Number(style.opacity) * Number(style.fillOpacity) * (color[3] ?? 1)
          });
          return;
        }
        if (!box.width || !box.height) return;
        var samples = [];
        [.12,.5,.88].forEach(function (x) {
          [.3,.5,.7].forEach(function (y) {
            samples.push(backdrop(new DOMPoint(box.x + x*box.width, box.y + y*box.height).matrixTransform(matrix)));
          });
        });
        function readable(lum) { return samples.every(function (s) { return contrast(lum,s) >= 4.5; }); }
        if (readable(luminance(color))) return;
        var ink = readable(.003) ? "dark" : readable(1) ? "light" : readable(0) ? "black" : "plate";
        updates.push(function () {
          node.dataset.fwInk = ink;
          if (ink !== "plate") return;
          // A label crossing a bar edge needs one continuous background.
          var rect = document.createElementNS(svg.namespaceURI, "rect");
          rect.dataset.fwPlate = "";
          rect.setAttribute("fill", "none");
          rect.setAttribute("x",box.x-2); rect.setAttribute("y",box.y);
          rect.setAttribute("width",box.width+4); rect.setAttribute("height",box.height);
          rect.setAttribute("rx",2);
          if (style.transform !== "none") rect.style.transform = style.transform;
          node.before(rect);
        });
      });
    });
    updates.forEach(function (update) { update(); });
  }

  function mountFooter() {
    document.body.appendChild(foot);
    chartLabels();
    new MutationObserver(chartLabels).observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    onScroll();
  }
  mountHeader();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountFooter);
  else mountFooter();
})();
