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
  /* inside an embed (the Barometer on Market Overview) the parent page already has the header */
  try { if (window.top !== window.self) return; } catch (e) { return; }
  window.__fwChrome = true;

  var ROOT = me.getAttribute("data-root") || "";
  var ctx = {};
  try { ctx = JSON.parse(me.getAttribute("data-ctx") || "{}"); } catch (e) { ctx = {}; }
  var NAV = [
    ["news", "Financial News"], ["market", "Market Overview"], ["literacy", "Financial Literacy"],
    ["learn", "Learning Hub"], ["companies", "Company Analysis"], ["about", "About Us"]
  ];
  var ACCENT = { news: "#ff5c9e", market: "#ff8a3d", literacy: "#1fc7b6", learn: "#a184ff",
                 companies: "#ffc94d", about: "#f3ebdd", home: "#f3ebdd" };
  var accent = ACCENT[ctx.section] || ACCENT.home;
  var THEME_KEY = "finaware-theme";
  var html = document.documentElement;
  var themed = html.hasAttribute("data-theme");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* smoother navigation: a short cross-fade between pages (browsers that
     support cross-document view transitions; others just load as before),
     and prefetch a page when the pointer rests on its link. */
  if (document.head && !document.querySelector("style[data-fw-vt]")) {
    var vt = document.createElement("style");
    vt.setAttribute("data-fw-vt", "");
    vt.textContent = "@view-transition{navigation:auto}" +
      "::view-transition-old(root),::view-transition-new(root){animation-duration:.2s;animation-timing-function:ease-out}" +
      "::view-transition-group(fw-header){animation-duration:0s}" +
      "@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}";
    document.head.appendChild(vt);
    if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
      var sr = document.createElement("script");
      sr.type = "speculationrules";
      sr.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" },
        { not: { href_matches: "*.json" } }] }, eagerness: "moderate" }] });
      document.head.appendChild(sr);
    }
  }

  /* fonts are document-wide, so one <link> serves the shadow roots too */
  if (!document.querySelector("link[data-fw-fonts]")) {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.setAttribute("data-fw-fonts", "");
    l.href = "https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&display=swap";
    document.head && document.head.appendChild(l);
  }
  if (themed) {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (saved === "light" || saved === "dark") html.setAttribute("data-theme", saved);
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function href(p) { return ROOT + p; }

  var BASE_CSS =
    ":host{all:initial;display:block;width:100%;flex:0 0 100%;max-width:none;" +
    "font:400 15px/1.5 Figtree,system-ui,-apple-system,'Segoe UI',sans-serif;color:#f3ebdd;--a:" + accent + "}" +
    "*{box-sizing:border-box}a{color:inherit}" +
    ":focus-visible{outline:3px solid var(--a);outline-offset:2px;border-radius:4px}" +
    ".in{width:min(1440px,100% - 3rem);margin-inline:auto}" +
    "@media (max-width:480px){.in{width:calc(100% - 1.5rem)}}";

  /* ------------------------------------------------------------ header */
  var top = document.createElement("div");
  top.setAttribute("data-fw", "header");
  top.style.cssText = "display:block;width:100%;order:-9999;position:relative;z-index:2147483000;margin:0 0 0 0;view-transition-name:fw-header";
  var tsr = top.attachShadow({ mode: "open" });

  var navHtml = NAV.map(function (n) {
    var cur = n[0] === ctx.section;
    return '<a href="' + href(n[0] + "/index.html") + '" style="--c:' + (ACCENT[n[0]] || "#f3ebdd") + '"' + (cur ? ' aria-current="page"' : "") + ">" + n[1] + "</a>";
  }).join("");

  var crumbs = (ctx.crumbs || []).map(function (c, i, all) {
    var last = i === all.length - 1;
    var inner = c[1] && !last ? '<a href="' + href(c[1]) + '">' + esc(c[0]) + "</a>" : '<span aria-current="' + (last ? "page" : "false") + '">' + esc(c[0]) + "</span>";
    return "<li>" + inner + "</li>";
  }).join("");

  var links = (ctx.top || []).map(function (l) {
    return '<a class="ctx" href="' + href(l[1]) + '">' + esc(l[0]) + "</a>";
  }).join("");

  var sub = (ctx.subnav || []).length ? '<nav class="sub" aria-label="Analyses for this company">' + ctx.subnav.map(function (s) {
    return '<a href="' + href(s[1]) + '"' + (s[2] ? ' aria-current="page"' : "") + ">" + esc(s[0]) + "</a>";
  }).join("") + "</nav>" : "";

  var sunSvg = "";

  var toggle = '<button class="theme" type="button" aria-label="Switch light or dark theme" hidden><span aria-hidden="true"></span></button>';

  tsr.innerHTML = "<style>" + BASE_CSS +
    ".bar{background:#060d24;position:relative}" +
    /* section key: five colours, the current section's segment is taller */
    ".key{display:grid;grid-template-columns:repeat(5,1fr);height:6px;align-items:start}" +
    ".key span{height:3px}.key span.on{height:6px}" +
    ".row{display:flex;align-items:center;gap:1.4rem;min-height:62px}" +
    ".logo{text-decoration:none;color:#f3ebdd;font:800 21px/1 Figtree,system-ui,sans-serif;letter-spacing:.04em}" +
    ".logo:hover{color:#fff}" +
    "nav.main{display:flex;gap:.15rem;margin-left:auto;flex-wrap:nowrap}" +
    "nav.main a{padding:.5rem .65rem;text-decoration:none;color:#c3cbea;font-weight:600;font-size:14.5px;border-bottom:3px solid transparent}" +
    "nav.main a:hover{color:#fff;border-bottom-color:var(--c)}" +
    "nav.main a[aria-current]{color:#fff;border-bottom-color:var(--c)}" +
    ".theme,.burger{flex:none;width:44px;height:44px;border-radius:3px;border:2px solid #273a78;background:transparent;color:#f3ebdd;cursor:pointer;display:grid;place-items:center}" +
    ".theme:hover,.burger:hover{border-color:#f3ebdd}.theme[hidden]{display:none}" +
    ".theme span{width:16px;height:16px;border-radius:50%;background:linear-gradient(90deg,#f3ebdd 50%,transparent 50%);box-shadow:inset 0 0 0 2px #f3ebdd}" +
    ".burger{display:none;margin-left:auto}.burger span,.burger span::before,.burger span::after{display:block;width:18px;height:2px;background:currentColor;position:relative;content:''}" +
    ".burger span::before{position:absolute;top:-6px}.burger span::after{position:absolute;top:6px}" +
    ".crumbs{background:#0b1638;color:#a3aed6;font-size:14px;border-bottom:1px solid #273a78}" +
    ".crumbs .in{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem 1.4rem;padding:.6rem 0}" +
    "ol{list-style:none;display:flex;flex-wrap:wrap;margin:0;padding:0;gap:.2rem}" +
    "ol li+li::before{content:'/';margin:0 .5rem;color:#4c5b95}" +
    "ol a{color:#c3cbea}ol a:hover{color:#fff}" +
    "ol [aria-current=page]{color:#f3ebdd;font-weight:600}" +
    ".ctxs{display:flex;flex-wrap:wrap;gap:.3rem 1.2rem;margin-left:auto}" +
    ".ctx{color:#f3ebdd;font-weight:700;text-decoration:underline;text-decoration-color:var(--a);text-decoration-thickness:2px;text-underline-offset:.2em}" +
    ".ctx:hover{color:var(--a)}" +
    ".sub{display:inline-flex;border:2px solid #273a78;border-radius:3px;overflow:hidden}" +
    ".sub a{padding:.3rem .8rem;text-decoration:none;color:#c3cbea;font-weight:600;font-size:13.5px;border-right:2px solid #273a78}" +
    ".sub a:last-child{border-right:0}.sub a:hover{color:#fff}" +
    ".sub a[aria-current]{background:var(--a);color:#0b1638}" +
    "@media (max-width:1120px){.burger{display:grid}nav.main{display:none;position:absolute;left:0;right:0;top:68px;flex-direction:column;background:#060d24;padding:.5rem 1rem 1rem;border-bottom:2px solid #273a78;z-index:5}" +
    ".open nav.main{display:flex}nav.main a{padding:.8rem .4rem;font-size:16px;border-bottom:0;border-left:4px solid transparent}" +
    "nav.main a[aria-current],nav.main a:hover{border-left-color:var(--c)}.ctxs{margin-left:0}}" +
    ".skip{position:absolute;left:1rem;top:-100px;z-index:10;padding:.6rem 1rem;background:#f3ebdd;color:#0b1638;font-weight:700;border-radius:3px}" +
    ".skip:focus{top:.6rem}" +
    "@media print{:host{display:none}}" +
    "</style>" +
    '<a class="skip" href="#">Skip to content</a>' +
    '<header class="bar"><div class="key" aria-hidden="true">' + NAV.slice(0, 5).map(function (n) {
      return '<span style="background:' + ACCENT[n[0]] + '"' + (n[0] === ctx.section ? ' class="on"' : "") + "></span>";
    }).join("") + '</div><div class="in row">' +
    '<a class="logo" href="' + href("index.html") + '" aria-label="Finaware home">FINAWARE</a>' +
    '<button class="burger" type="button" aria-expanded="false" aria-controls="fw-nav" aria-label="Menu"><span></span></button>' +
    '<nav class="main" id="fw-nav" aria-label="Main">' + navHtml + "</nav>" + toggle +
    "</div></header>" +
    (crumbs || links || sub ? '<div class="crumbs"><div class="in">' +
      (crumbs ? '<nav aria-label="Breadcrumb"><ol>' + crumbs + "</ol></nav>" : "") + sub +
      (links ? '<div class="ctxs">' + links + "</div>" : "") + "</div></div>" : "");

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
  if (themed) tbtn.hidden = false;
  tbtn.addEventListener("click", function () {
    var next = html.getAttribute("data-theme") === "light" ? "dark" : "light";
    html.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    document.dispatchEvent(new CustomEvent("fw:theme", { detail: next }));
  });

  /* ------------------------------------------------------------ footer */
  var foot = document.createElement("div");
  foot.setAttribute("data-fw", "footer");
  foot.style.cssText = "display:block;width:100%;order:9999;position:relative;z-index:2147483000;clear:both";
  var fsr = foot.attachShadow({ mode: "open" });

  var pn = (ctx.bottom || []).map(function (b) {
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
    ".pns{background:#0b1638;border-top:1px solid #273a78}.pns .in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.8rem;padding:1.1rem 0}" +
    ".pn{color:#f3ebdd;font-weight:700;text-decoration:underline;text-decoration-color:var(--a);text-decoration-thickness:2px;text-underline-offset:.2em}" +
    ".pn:hover{color:var(--a)}" +
    ".rule{background:#13214d;border-top:8px solid #1fc7b6;padding:2rem 0 2.2rem}" +
    ".rule h2{margin:0 0 .4rem;font:800 24px/1.2 Figtree,system-ui,sans-serif;color:#f3ebdd}" +
    ".rule .lead{margin:0 0 1rem;color:#a3aed6;max-width:44rem}.rule .lead a{color:#1fc7b6}" +
    "label{display:grid;gap:.3rem;margin:0 0 .9rem;font-weight:600;max-width:44rem}" +
    "input,textarea{font:inherit;color:#f3ebdd;background:#0b1638;border:2px solid #273a78;border-radius:3px;padding:.6rem .8rem;width:100%}" +
    "input:focus,textarea:focus{border-color:#1fc7b6;outline:none}" +
    ".acts{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}" +
    ".acts button{min-height:44px;padding:.5rem 1.1rem;border-radius:3px;font:inherit;font-weight:700;cursor:pointer;border:2px solid #1fc7b6}" +
    ".save{background:#1fc7b6;color:#0b1638}.use{background:transparent;color:#f3ebdd}.acts a{color:#1fc7b6;font-weight:700;margin-left:.4rem}" +
    ".msg{min-height:1.5em;margin:.8rem 0 0;color:#1fc7b6;font-weight:600}" +
    "footer{background:#060d24;color:#a3aed6;font-size:14px}" +
    "footer .in{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;align-items:center;padding:1.4rem 0 1.8rem}" +
    "footer strong{color:#f3ebdd;font:800 17px/1 Figtree,system-ui,sans-serif;letter-spacing:.04em}" +
    "footer a{color:#f3ebdd}footer .r{margin-left:auto}" +
    ".up{position:fixed;right:1.2rem;bottom:1.2rem;width:48px;height:48px;border-radius:3px;border:2px solid #273a78;" +
    "background:#13214d;color:#f3ebdd;font:700 20px/1 Figtree,system-ui,sans-serif;cursor:pointer;display:grid;place-items:center;" +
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

  function mountHeader() {
    var b = document.body;
    if (!b) return setTimeout(mountHeader, 10);
    b.insertBefore(top, b.firstChild);
  }
  function mountFooter() {
    document.body.appendChild(foot);
    if (!themed && html.hasAttribute("data-theme")) { themed = true; tbtn.hidden = false; }
    onScroll();
  }
  mountHeader();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountFooter);
  else mountFooter();
})();
