/* Finaware index pages: render lists from the JSON manifests in /data.
   Each index page sets <body data-view="home|news|market|literacy|learn|companies">
   and loads this file with data-root pointing at the site root. */
(function () {
  "use strict";
  var me = document.currentScript;
  var ROOT = (me && me.getAttribute("data-root")) || "";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
                "September", "October", "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function parse(d) { var p = d.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function human(d) { var x = parse(d); return x.getDate() + " " + MONTHS[x.getMonth()] + " " + x.getFullYear(); }
  function shortD(d) { var x = parse(d); return x.getDate() + " " + MONTHS[x.getMonth()].slice(0, 3) + " " + x.getFullYear(); }
  function weekRange(d) {
    var a = parse(d), b = new Date(a); b.setDate(a.getDate() + 4);
    return a.getDate() + (a.getMonth() !== b.getMonth() ? " " + MONTHS[a.getMonth()].slice(0, 3) : "") +
      "–" + b.getDate() + " " + MONTHS[b.getMonth()].slice(0, 3);
  }
  function get(name) {
    return fetch(ROOT + "data/" + name, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(name + ": " + r.status);
      return r.json();
    });
  }
  function fail(el, err) {
    el.innerHTML = '<p class="empty">This list did not load (' + esc(err.message) +
      "). Opened from disk? Serve the folder over http, for example with python3 -m http.server.</p>";
  }
  function savedRules() {
    try { return (JSON.parse(localStorage.getItem("mmr_rulebook_v1") || "{}").sections) || {}; } catch (e) { return {}; }
  }

  var view = document.body.getAttribute("data-view");

  /* Lists are drawn after the JSON arrives, so the browser cannot put the
     reader back where they were on Back. Filters live in the address
     (?tab=…&type=…) and the scroll position in sessionStorage instead. */
  var params = new URLSearchParams(location.search);
  function setParams(obj) {
    Object.keys(obj).forEach(function (k) {
      if (obj[k] && obj[k] !== "all") params.set(k, obj[k]); else params.delete(k);
    });
    var qs = params.toString();
    history.replaceState(history.state, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  }
  var SCROLL_KEY = "fw-scroll:" + location.pathname;
  if (view && view !== "home" && "scrollRestoration" in history) history.scrollRestoration = "manual";
  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ y: window.scrollY, q: location.search })); } catch (e) {}
  });
  function restoreScroll() {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (!nav || (nav.type !== "back_forward" && nav.type !== "reload") || location.hash) return;
    try {
      var s = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || "null");
      if (s && s.q === location.search) window.scrollTo(0, s.y);
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- home */
  if (view === "home") {
    get("news-free.json").then(function (free) {
      var e = free[0], el = $('[data-latest="news"]');
      if (e && el) el.innerHTML = "<small>" + esc(DAYS[parse(e.date).getDay()] + ", " + human(e.date)) + "</small><strong>" + esc(e.headline) + "</strong>";
    }).catch(function () {});
    get("market-weeks.json").then(function (w) {
      var e = w[0], el = $('[data-latest="market"]');
      if (e && el) el.innerHTML = "<small>Week of " + esc(weekRange(e.date)) + "</small><strong>" +
        esc((e.sector || e.cot).title) + "</strong>";
    }).catch(function () {});
    get("companies.json").then(function (cs) {
      var el = $('[data-latest="companies"]');
      if (el) el.innerHTML = cs.map(function (c) { return "<li>" + esc(c.ticker) + "</li>"; }).join("");
    }).catch(function () {});
    get("literacy.json").then(function (chs) {
      var el = $('[data-latest="literacy"]'), s = savedRules();
      var main = chs.filter(function (c) { return !c.bonus; });
      var done = main.filter(function (c) { return s[c.rulebook_id] && s[c.rulebook_id].text; }).length;
      if (el) el.innerHTML = '<ul class="chapters" aria-hidden="true">' + main.map(function (c) {
        return '<li class="' + (s[c.rulebook_id] && s[c.rulebook_id].text ? "done" : "") + '"></li>';
      }).join("") + "</ul><small>" + (done ? done + " of " + main.length + " rules written" : "Start with chapter 1, your family budget") + "</small>";
    }).catch(function () {});
    get("learn.json").then(function (as) {
      var el = $('[data-latest="learn"]');
      if (el) el.textContent = as.map(function (a) { return a.name; }).join(", ");
    }).catch(function () {});
  }

  /* ---------------------------------------------------------------- news */
  if (view === "news") {
    var panel = $("#news-panel");
    var state = { tab: params.get("tab") === "paid" ? "paid" : "free",
                  type: params.get("type") || "all", month: params.get("month") || "all" };
    var data = {};
    var hash = location.hash.replace("#", "");
    if (/^paid/.test(hash)) state.tab = "paid";

    Promise.all([get("news-free.json"), get("news-paid.json")]).then(function (r) {
      data.free = r[0]; data.paid = r[1];
      var months = {};
      data.free.concat(data.paid).forEach(function (e) { months[e.date.slice(0, 7)] = 1; });
      var sel = $("#month");
      Object.keys(months).sort().reverse().forEach(function (m) {
        var o = document.createElement("option");
        o.value = m; o.textContent = MONTHS[+m.slice(5) - 1] + " " + m.slice(0, 4);
        sel.appendChild(o);
      });
      if (!months[state.month]) state.month = "all";
      sel.value = state.month;
      render();
      var target = /^paid-/.test(hash) && document.getElementById(hash);
      if (target) target.scrollIntoView({block:"nearest"});
      else restoreScroll();
    }).catch(function (e) { fail(panel, e); });

    document.querySelectorAll("[data-tab]").forEach(function (t) {
      t.addEventListener("click", function () {
        state.tab = t.getAttribute("data-tab");
        history.replaceState(null, "", location.pathname + location.search);
        render();
      });
    });
    document.querySelectorAll("[data-type]").forEach(function (c) {
      c.addEventListener("click", function () { state.type = c.getAttribute("data-type"); render(); });
    });
    $("#month").addEventListener("change", function (e) {
      state.month = e.target.value;
      history.replaceState(null, "", location.pathname + location.search);
      render();
    });

    function render() {
      setParams({ tab: state.tab === "paid" ? "paid" : "", type: state.tab === "free" ? state.type : "", month: state.month });
      document.querySelectorAll("[data-tab]").forEach(function (t) {
        t.setAttribute("aria-selected", String(t.getAttribute("data-tab") === state.tab));
      });
      $("#type-filter").hidden = state.tab !== "free";
      document.querySelectorAll("[data-type]").forEach(function (c) {
        c.setAttribute("aria-pressed", String(c.getAttribute("data-type") === state.type));
      });
      var list = (data[state.tab] || []).filter(function (e) {
        return (state.tab !== "free" || state.type === "all" || e.type === state.type) &&
               (state.month === "all" || e.date.slice(0, 7) === state.month);
      });
      if (!list.length) {
        panel.innerHTML = '<p class="empty">No reports match these filters. Choose All, or another month.</p>';
        return;
      }
      var lead = "";
      if (state.tab === "free" && state.type === "all" && state.month === "all") {
        var latest = list.shift();
        lead = '<article class="latest-issue"><div>Latest · ' + esc(latest.label) + ' · ' + human(latest.date) +
          '</div><h2><a href="' + ROOT + esc(latest.url) + '">' + esc(latest.headline || latest.title) +
          '</a></h2><a class="link" href="' + ROOT + esc(latest.url) + '">Read brief →</a></article>';
      }
      var groups = [], cur = null;
      list.forEach(function (e) {
        var m = e.date.slice(0, 7);
        if (!cur || cur.m !== m) { cur = { m: m, items: [] }; groups.push(cur); }
        cur.items.push(e);
      });
      panel.innerHTML = lead + groups.map(function (g) {
        return '<section class="month"><h2 class="month-head">' + MONTHS[+g.m.slice(5) - 1] + " " + g.m.slice(0, 4) +
          '</h2><ul class="issue-list">' + g.items.map(card).join("") + "</ul></section>";
      }).join("");
    }

    function card(e) {
      var paid = e.type === "paid";
      var id = paid ? ' id="paid-' + e.id + '"' : "";
      var date = paid ? weekRange(e.date) : human(e.date);
      var points = (e.summary || []).map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("");
      return '<li' + id + '><a class="issue-link ' + esc(e.type) + '" href="' + ROOT + esc(e.url) + '">' +
        '<span>' + esc(e.label) + '</span><time datetime="' + e.date + '">' + esc(date) + '</time>' +
        '<strong>' + esc(e.headline || e.title) + '</strong><b aria-hidden="true">→</b></a>' +
        (points ? '<details><summary>Key points</summary><ul>' + points + '</ul></details>' : '') + '</li>';
    }
  }

  /* ---------------------------------------------------------------- market */
  if (view === "market") {
    var box = $("#weeks");
    var filter = /^(sector|cot)$/.test(params.get("show") || "") ? params.get("show") : "all";
    var weeks = [];
    get("market-weeks.json").then(function (w) { weeks = w;
      var selected = weeks.find(function (item) { return item.date === params.get("week"); });
      if (selected) {
        weeks = [selected];
        filter = "all";
        document.querySelector(".toolbar").innerHTML = '<strong>Week of ' + esc(weekRange(selected.date)) +
          '</strong> <a class="link" href="index.html">All weeks →</a>';
      }
      draw(); jump(); }).catch(function (e) { fail(box, e); });
    document.querySelectorAll("[data-filter]").forEach(function (c) {
      c.addEventListener("click", function () { filter = c.getAttribute("data-filter"); draw(); });
    });
    function jump() {
      var t = location.hash && document.getElementById(location.hash.slice(1));
      if (t) t.scrollIntoView(); else restoreScroll();
    }
    function rep(kind, r) {
      var label = kind === "sector" ? "Sector report" : "COT positioning";
      if (!r) return '<div class="rep ' + kind + ' missing"><span class="what">' + label + "</span><p>Not published this week.</p></div>";
      return '<a class="rep ' + kind + '" href="' + ROOT + esc(r.url) + '"><span class="what">' + label + "</span>" +
        (r.badge ? ' <span class="note">' + esc(r.badge) + "</span>" : "") + "<h4>" + esc(r.title) + "</h4>" +
        (r.summary && r.summary[0] ? "<p>" + esc(r.summary[0]) + "</p>" : "") + "</a>";
    }
    function draw() {
      setParams({ show: filter });
      document.querySelectorAll("[data-filter]").forEach(function (c) {
        c.setAttribute("aria-pressed", String(c.getAttribute("data-filter") === filter));
      });
      box.innerHTML = weeks.filter(function (w) {
        return filter === "all" || (filter === "sector" ? w.sector : w.cot);
      }).map(function (w) {
        var cells = filter === "sector" ? rep("sector", w.sector) :
                    filter === "cot" ? rep("cot", w.cot) : rep("sector", w.sector) + rep("cot", w.cot);
        return '<section class="week' + (filter !== "all" ? " single" : "") + '" id="week-' + w.id + '"><div class="week-when"><h3>' +
          esc(weekRange(w.date)) + "</h3>" + (w.paid ? '<a class="link" href="' + ROOT + esc(w.paid) + '">Paid report for this week</a>' : "") +
          "</div>" + cells + "</section>";
      }).join("");
    }
  }

  /* ---------------------------------------------------------------- literacy */
  if (view === "literacy") {
    var jl = $("#journey"), segs = $("#segments");
    var saved = savedRules();
    get("literacy.json").then(function (chs) {
      var main = chs.filter(function (c) { return !c.bonus; });
      var done = main.filter(function (c) { return saved[c.rulebook_id] && saved[c.rulebook_id].text; }).length;
      $("#progress-text").textContent = done + " of " + main.length + " rules written";
      segs.innerHTML = main.map(function (c) {
        var ok = saved[c.rulebook_id] && saved[c.rulebook_id].text;
        return '<li><a class="' + (ok ? "done" : "") + '" href="#ch-' + c.number + '" aria-label="Chapter ' + c.number +
          (ok ? ", rule written" : ", not started") + '">' + c.number + "</a></li>";
      }).join("");
      jl.innerHTML = chs.map(function (c) {
        var ok = c.rulebook_id && saved[c.rulebook_id] && saved[c.rulebook_id].text;
        var status = c.bonus ? "Bonus chapter, not counted in the nine" : ok ? "Rule written" : "Not started";
        return '<li class="chap' + (ok ? " done" : "") + (c.bonus ? " bonus" : "") + '" id="ch-' + (c.number || "bonus") + '">' +
          '<span class="chap-num" aria-hidden="true">' + (c.bonus ? "Bonus" : c.number) + "</span>" +
          "<div><h3>" + (c.bonus ? "" : '<span class="visually-hidden">Chapter ' + c.number + ": </span>") + esc(c.title) + "</h3>" +
          "<p>" + esc(c.theme) + " " + esc(c.posts) + '.</p><span class="status">' + status + "</span></div>" +
          '<div class="chap-actions"><a class="link" href="' + ROOT + esc(c.lesson) + '">Read the lesson</a>' +
          (c.simulator ? '<a class="btn" href="' + ROOT + esc(c.simulator) + '">Open the simulator</a>' : "") +
          "</div></li>";
      }).join("");
      restoreScroll();
    }).catch(function (e) { fail(jl, e); });
  }

  /* ---------------------------------------------------------------- learn */
  if (view === "learn") {
    var ul = $("#assets");
    get("learn.json").then(function (as) {
      ul.innerHTML = as.map(function (a) {
        return '<li class="asset"><h3>' + esc(a.name) + "</h3><p>" + esc(a.description) + "</p>" +
          '<div class="row"><a class="btn" href="' + ROOT + esc(a.lessons) + '">Start the lessons</a>' +
          '<a class="link" href="' + ROOT + esc(a.simulator) + '">Simulator</a></div></li>';
      }).join("");
    }).catch(function (e) { fail(ul, e); });
  }

  /* ---------------------------------------------------------------- companies */
  if (view === "companies") {
    var body = $("#co-body"), q = $("#co-search"), sec = $("#co-sector"), count = $("#co-count");
    var all = [];
    get("companies.json").then(function (cs) {
      all = cs;
      Object.keys(cs.reduce(function (m, c) { m[c.sector] = 1; return m; }, {})).sort().forEach(function (s) {
        var o = document.createElement("option"); o.value = s; o.textContent = s; sec.appendChild(o);
      });
      q.value = params.get("q") || "";
      sec.value = params.get("sector") || "";
      if (sec.value !== (params.get("sector") || "")) sec.value = "";
      draw();
      restoreScroll();
    }).catch(function (e) { fail(body, e); });
    q.addEventListener("input", draw);
    /* the whole row opens the company; the ticker stays the real link for keyboards */
    body.addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-href]");
      if (!tr || e.target.closest("a") || String(window.getSelection())) return;
      if (e.metaKey || e.ctrlKey) window.open(tr.getAttribute("data-href")); else location.href = tr.getAttribute("data-href");
    });
    sec.addEventListener("change", draw);
    function draw() {
      setParams({ q: q.value.trim(), sector: sec.value });
      var term = q.value.trim().toLowerCase();
      var list = all.filter(function (c) {
        return (!term || (c.ticker + " " + c.name).toLowerCase().indexOf(term) >= 0) &&
               (!sec.value || c.sector === sec.value);
      });
      count.textContent = list.length + (list.length === 1 ? " company" : " companies");
      body.innerHTML = list.length ? list.map(function (c) {
        var kinds = c.analyses.map(function (a) {
          return a.kind === "full-analysis" ? "Full" : a.kind === "fair-price" ? "Fair price" : "12 questions";
        }).join(", ");
        return '<tr data-href="' + ROOT + esc(c.url) + '"><td class="tk"><a href="' + ROOT + esc(c.url) + '">' + esc(c.ticker) + "</a></td>" +
          "<td>" + esc(c.name) + '</td><td class="dim">' + esc(c.sector) + '</td><td class="dim">' + kinds +
          '</td><td class="num dim">' + (c.newest ? shortD(c.newest) : "") + "</td></tr>";
      }).join("") : '<tr><td colspan="5" class="empty">No company matches “' + esc(q.value) + '”. Clear the search or choose All sectors.</td></tr>';
    }
  }
})();
