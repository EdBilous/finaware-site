// Browse reports by publication date (briefs) or trading week (research).
(async function () {
  const root = new URL("../../", document.currentScript.src);
  const url = path => new URL(path, root).href;
  const load = async name => {
    const response = await fetch(url("data/" + name + ".json"));
    if (!response.ok) throw Error(name);
    return response.json();
  };
  const [free, paid, weeks] = await Promise.all(["news-free", "news-paid", "market-weeks"].map(load));
  const groups = {free, paid};
  for (const key of ["sector", "cot"]) {
    groups[key] = weeks.filter(w => w[key]).map(w => ({...w[key], date:w.date}));
  }
  const matches = item => new URL(item.url, root).pathname === location.pathname;
  const overview = document.body.dataset.view === "market";
  const selected = new URLSearchParams(location.search).get("week") || location.hash.slice(6);
  const kind = overview ? "overview" : Object.keys(groups).find(k => groups[k].some(matches));
  if (!kind) return;
  const series = overview ? weeks.map(w=>({
    date:w.date, url:"market/index.html?week="+w.date, title:w.sector?.title || w.cot?.title || "Market overview"
  })) : groups[kind];
  const index = overview ? Math.max(0,series.findIndex(w=>w.date===selected)) : series.findIndex(matches);
  const current = series[index];
  const premium = document.documentElement.dataset.access === "premium";
  const daily = kind === "free";
  const names = {overview:"Market overview",free:"News", paid:"Premium Research", sector:"Sector report", cot:"COT positioning"};
  const day = iso => new Date(iso + "T12:00:00Z");
  const shift = (iso,n) => new Date(+day(iso)+n*86400000).toISOString().slice(0,10);
  const offset = iso => (day(iso).getUTCDay()+6)%7;
  const monday = iso => shift(iso,-offset(iso));
  const fmt = (iso,opts={day:"numeric",month:"short",year:"numeric"}) =>
    day(iso).toLocaleDateString("en-GB",{...opts,timeZone:"UTC"});
  const periodEnds = new Map(series.map(item=>[item.date,item.period_end || shift(item.date,4)]));
  const inMonth = (item,month) => item.date.startsWith(month) ||
    (!daily && periodEnds.get(item.date).startsWith(month));
  const range = new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
  const label = iso => daily ? fmt(iso) : range.formatRange(day(iso),day(periodEnds.get(iso)));
  if (kind==="paid") {
    const crumb = document.querySelector('[data-fw="header"]').shadowRoot.querySelector('ol [aria-current=page]');
    if (crumb) crumb.textContent = label(current.date);
  }
  const marketWeekLink=kind==="paid" && document.querySelector('[data-fw="header"]').shadowRoot.querySelector('.ctx[href*="market/index.html"]');
  const preview = kind==="paid" && !premium;
  const marketReport = kind==="sector" || kind==="cot";
  const railWidth = 1520;
  const railQuery = "(min-width:"+railWidth+"px) and (min-height:720px)";
  const host = document.createElement("fw-issues");
  host.dataset.fw = "issues";
  host.style.cssText = "position:sticky;top:0;z-index:2147482000;order:-9998;width:100%;max-width:none;flex:none;grid-column:1/-1;clear:both";
  const shadow = host.attachShadow({mode:"open"});
  shadow.innerHTML = `
    <style>
      :host{display:block;font:500 15px/1.45 system-ui,sans-serif;color:var(--fw-heading)}
      *{box-sizing:border-box}
      nav,dialog{background:var(--fw-page);color:var(--fw-heading);border:1px solid var(--fw-line)}
      nav,.row{display:flex;align-items:center;justify-content:center;gap:6px}
      nav{padding:5px;border-inline:0}
      button,a,select{font:inherit;color:inherit;background:transparent;cursor:pointer;border:none;
        text-decoration:none;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;padding:7px 12px;min-height:40px}
      select,.pick{background:var(--fw-panel);border:1px solid var(--fw-line);font-weight:650}
      a:hover,button:hover{background:var(--fw-panel);color:var(--fw-link);text-decoration:underline}
      :focus-visible{outline:2px solid var(--fw-link)}
      dialog{width:min(440px,96vw);max-height:85dvh;border-radius:16px;padding:18px;margin:auto;overscroll-behavior:contain}
      dialog::backdrop{background:#050d1c88}
      .row{justify-content:space-between;margin-bottom:10px}
      .row button,.arrow{font-size:20px}
      .grid{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;gap:2px}
      .grid span{font-size:13px;color:var(--fw-muted);padding:6px 0}
      .grid a{padding:0;background:var(--fw-panel);color:var(--fw-link);font-weight:650}
      .grid a:hover{outline:2px solid var(--fw-link)}
      .pick{white-space:nowrap}
      .grid [aria-current]{background:var(--fw-heading);color:var(--fw-page)}
      .list [aria-current]{background:color-mix(in srgb,var(--fw-link) 10%,var(--fw-page));box-shadow:inset 3px 0 var(--fw-link)}
      .list a{font-weight:400;color:var(--fw-copy);line-height:1.48;border-radius:0}
      .list a:hover{color:var(--fw-link);text-decoration:none;background:color-mix(in srgb,var(--fw-link) 7%,var(--fw-page))}
      .list a small{display:block;color:var(--fw-muted);font-weight:600;margin-bottom:3px;font-size:13px}
      .list a[aria-current] small{color:var(--fw-link)}
      .list a{display:block;padding:10px;text-align:left;border-bottom:1px solid var(--fw-line)}
      h3{margin:18px 0 6px;font-size:14px;color:var(--fw-muted)}
      .arrow{min-width:40px;padding:3px}
      .caption{color:var(--fw-muted);margin-right:12px}
      @media(max-width:680px){.caption{display:none}nav{gap:1px;font-size:14px}nav button{padding:5px}.arrow{min-width:32px}}
      @media(max-width:370px){nav{font-size:13px}dialog{padding:10px}}
      aside{display:none}
      @media ${railQuery}{
        :host([wide]) nav{display:none}
        aside{display:block;position:absolute;top:30px;width:280px;max-height:var(--rail-height,calc(100dvh - 76px));
          overflow:auto;scrollbar-width:thin;padding:0 6px}
        .dates{right:calc(50% + 440px)}
        .sections{left:calc(50% + 440px)}
        aside h3{margin:0 0 12px;color:var(--fw-muted);font-size:13px;text-transform:uppercase;letter-spacing:.07em}
        aside .list h3{margin-top:24px}
        aside .grid a{min-height:35px}
        aside .grid span{padding:7px 0}
        aside .list a{padding:11px 10px;font-size:14px}
        aside .list a[aria-current]{border-radius:6px;border-color:transparent}
        aside .list a span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        aside .row select:only-child{width:100%}
        aside .row strong{font-weight:600}
        aside h3{margin-inline:10px}
        aside .list h3:first-child{margin-top:20px;margin-bottom:4px}
        .sections > .list:first-child h3:first-child{margin-top:10px}
        aside summary{padding:12px 10px;color:var(--fw-link);cursor:pointer}
        aside summary:hover{text-decoration:underline}
        aside .row a{padding:4px}
        .sections a[aria-current]{background:var(--fw-panel);color:var(--fw-link);border-left:3px solid;padding-left:9px}
        aside .grid a[aria-current]{background:var(--fw-heading);color:var(--fw-page)}
      }
      @media print{:host{display:none!important}}
    </style>
    <nav aria-label="Issue navigation">
      <span class="caption"></span><span id="older"></span>
      <button class="pick" aria-haspopup="dialog"></button><span id="newer"></span>
      <button id="contents" hidden style="display:none">Contents</button>
    </nav>
    <dialog aria-labelledby="title"><div class="row"><strong id="title"></strong>
      <button aria-label="Close">×</button></div><div id="body"></div></dialog>`;
  const get = selector => shadow.querySelector(selector);
  const dialog = get("dialog");
  const body = get("#body");
  const make = (parent,tag,text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  function link(parent,item,text) {
    const a = make(parent,"a",text);
    a.href = url(item.url);
    const split = text.indexOf(" · ");
    if (split>0 && parent.classList.contains("list")) {
      a.textContent = "";
      make(a,"small",text.slice(0,split));
      make(a,"span",text.slice(split+3));
      a.title = text;
    }
    if (item === current) a.setAttribute("aria-current","page");
    return a;
  }
  get(".caption").textContent = current.label || names[kind];
  get(".pick").textContent = label(current.date)+"  ▾";
  get(".pick").title = daily ? "Choose a date" : "Choose a week";
  for (const [id,n,arrow] of [["older",1,"←"],["newer",-1,"→"]]) {
    const item = series[index+n];
    const slot = get("#"+id);
    slot.style.minWidth = "32px";
    if (!item) continue;
    const a = link(slot,item,arrow);
    a.className = "arrow";
    a.title = id+" · "+label(item.date)+" · "+(item.headline || item.title);
    a.setAttribute("aria-label",a.title);
  }
  get(".row button").onclick = () => dialog.close();
  dialog.onclick = e => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
    }
  };
  function open(title) {
    get("#title").textContent = title;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function calendar(container, sidebar = false) {
    container.innerHTML = '<div class="row"><select aria-label="Month"></select></div><div class="grid"></div><div class="list"></div>';
    const month = container.querySelector("select");
    const list = container.querySelector(".list");
    const grid = container.querySelector(".grid");
    const months = new Set(series.map(i=>i.date.slice(0,7)));
    if (!daily) for (const end of periodEnds.values()) months.add(end.slice(0,7));
    for (const m of [...months].sort().reverse()) {
      month.add(new Option(fmt(m+"-01",{month:"long",year:"numeric"}),m));
    }
    month.value = current.date.slice(0,7);
    function draw() {
      const items = series.filter(i => inMonth(i,month.value));
      list.replaceChildren();
      grid.replaceChildren();
      if (daily) {
        for (const d of ["Mo","Tu","We","Th","Fr","Sa","Su"]) make(grid,"span",d);
        const first = month.value+"-01";
        for(let i=0;i<offset(first);i++) make(grid,"span","");
        for(let date=first;date.startsWith(month.value);date=shift(date,1)) {
          const item = items.find(i=>i.date===date);
          const num = String(day(date).getUTCDate());
          if (!item) { make(grid,"span",num); continue; }
          const a = link(grid,item,num);
          a.title = fmt(date)+" · "+(item.headline || item.title);
          a.setAttribute("aria-label",a.title);
        }
      }
      if (sidebar && !daily) {
        make(list,"h3","Weekly archive");
        for (const item of items) link(list,item,label(item.date)+" · "+(item.headline || item.title));
        return;
      }
      if (sidebar) {
        make(list,"h3",month.value === current.date.slice(0,7) ? "This week" : "Latest in month");
        const visible = month.value === current.date.slice(0,7) ? series.filter(i=>monday(i.date)===week) : items.slice(0,7);
        for (const item of visible) link(list,item,fmt(item.date,{day:"numeric",month:"short"})+" · "+item.headline);
        return;
      }
      make(list,"h3",daily ? "News by date" : names[kind]+" by week");
      for (const item of items) link(list,item,label(item.date)+" · "+(item.headline || item.title));
    }
    month.onchange = draw;
    draw();
    if (index) link(container.querySelector(".row"),series[0],"Latest →");
  }
  get(".pick").onclick = () => {
    calendar(body);
    open(daily ? "Financial News" : names[kind]);
  };
  if (document.readyState === "loading") await new Promise(resolve=>document.addEventListener("DOMContentLoaded",resolve,{once:true}));
  document.querySelector('[data-fw="header"]').after(host);
  const headingSelector = kind==="sector"
    ? "body > section:not(.cover,:first-of-type) > h1, body > .sheet:not(.cover) > .title, body > .sheet:not(.cover,:has(> h1, > .title)) > h2:first-of-type"
    : ".headline,h2,section#cover > h1";
  const headings = overview ? [] : [...document.querySelectorAll(headingSelector)].filter(h=>h.textContent.trim() && h.getClientRects().length);
  if (kind==="paid" && headings.length) {
    host.dataset.contents="true";
    const cover=document.querySelector("main > #s1 > h2:first-child:has(+ h1)");
    if (cover && /^1\. Cover$/i.test(cover.textContent.trim())) {
      const print=document.createElement("span");
      print.textContent=cover.textContent;
      cover.replaceChildren(print);
      make(cover,"span","Premium Research").hidden=true;
    }
  }
  if (kind==="cot") {
    // The exported COT chart redraws on resize and market changes. Preserve
    // both endpoint dates and place the final reading outside the plotted line.
    const plot=document.querySelector("#chart");
    if (plot) {
      function spaceLabels() {
        const svg=plot.querySelector("svg");
        if (!svg || !svg.viewBox.baseVal.width) return;
        const dates=[...svg.querySelectorAll('text[text-anchor="middle"]')];
        let right=Infinity;
        for (const tick of dates.reverse()) {
          const box=tick.getBBox();
          if (box.x+box.width+8>right) tick.classList.add("fw-duplicate");
          else right=box.x;
        }
        const value=svg.querySelector("circle + text:last-child");
        if (value) value.setAttribute("x",svg.viewBox.baseVal.width-3);
      }
      spaceLabels();
      new MutationObserver(spaceLabels).observe(plot,{childList:true});
    }
    const meta=document.querySelector("main > header > h1 + p");
    const parts=meta?.textContent.split(" · ");
    const snapshot=parts?.[2]?.match(/^Tuesday position snapshot: (\d{4}-\d{2}-\d{2})$/);
    if (snapshot && parts.length===5) {
      const details=document.createElement("details");
      details.className="fw-source";
      make(details,"summary",parts[0]+" · Positions as of "+fmt(snapshot[1]));
      meta.before(details);
      details.append(meta);
    }
  }
  if (kind==="sector") {
    // Retain editorial and source notes without making them the cover story.
    const meta=document.querySelector(".sheet.cover > .meta");
    if (meta) {
      const details=document.createElement("details");
      details.className="fw-source";
      const warning=meta.querySelector("b")?.textContent;
      make(details,"summary",warning && /preliminary|incomplete/i.test(warning) ? warning+" · Report notes" : "Report notes");
      meta.before(details);
      details.append(meta);
    }
    const period=document.querySelector(".sheet.cover > .period");
    if (period && period.nextElementSibling?.textContent.trim().startsWith(period.textContent.trim()+" · ")) {
      period.classList.add("fw-duplicate");
    }
    const banner=document.querySelector("body > section:first-of-type > header");
    if (banner && /WEEKLY SECTOR REPORT/i.test(banner.textContent)) {
      banner.classList.add("fw-duplicate");
      const label=document.createElement("div");
      label.className="kicker fw-market-title";
      label.hidden=true;
      label.textContent="US markets · Sector report";
      make(label,"span",range.formatRange(day(current.date),day(periodEnds.get(current.date))));
      banner.after(label);
    }
    const coverLabel=document.querySelector(".sheet.cover > .kicker")?.textContent.trim().toLowerCase();
    for (const sheet of document.querySelectorAll("body > .sheet,body > section")) {
      const title=sheet.querySelector(":scope > :is(h1,.title)");
      const sub=sheet.querySelector(":scope > :is(h2,h3):not(.title)");
      if (title && sub && title.textContent.trim()===sub.textContent.trim()) sub.classList.add("fw-duplicate");
      const kicker=sheet.querySelector(":scope > .kicker");
      for (const el of [kicker,title]) {
        if (!el || el.children.length) continue;
        const prefix=el.textContent.match(/^Page \d+\s*[·—–:\/-]\s*/i);
        if (prefix) {
          el.textContent=el.textContent.slice(prefix[0].length);
          el.prepend(Object.assign(document.createElement("span"),{className:"fw-duplicate",textContent:prefix[0]}));
        }
      }
      if (kicker && !sheet.classList.contains("cover")) {
        const label=kicker.innerText.trim().toLowerCase();
        if (label===coverLabel || label===title?.innerText.trim().toLowerCase()) kicker.classList.add("fw-duplicate");
      }
    }
    // Split the print cover's two index readings without changing their values.
    const stats=document.querySelector("body > section:first-of-type > aside");
    if (stats && !stats.children.length) {
      const pairs=stats.textContent.trim().split(/\u3000{2,}/).map(pair=>pair.trim().split(/\u3000+/));
      if (pairs.length===2 && pairs.every(pair=>pair.length===2)) {
        stats.replaceChildren();
        stats.classList.add("fw-indices");
        for (const [name,value] of pairs) {
          const row=make(stats,"span",name);
          make(row,"strong",value);
        }
      }
    }
  }
  if (marketReport) {
    const notes=[...document.querySelectorAll("details.fw-source")];
    let closed=[];
    window.addEventListener("beforeprint",()=>{
      closed=notes.filter(note=>!note.open);
      closed.forEach(note=>note.open=true);
    });
    window.addEventListener("afterprint",()=>closed.forEach(note=>note.open=false));
  }
  if (daily || kind==="sector") {
    document.querySelectorAll(".slide svg[viewBox],body > :is(section,.sheet) svg[viewBox]").forEach((svg,i)=>{
      if (svg.viewBox.baseVal.width<600 || !svg.querySelector("text")) return;
      const frame=document.createElement("div");
      frame.className="fw-chart";
      frame.style.setProperty("--chart-width",svg.viewBox.baseVal.width+"px");
      svg.before(frame);
      const toggle=make(frame,"button","Enlarge chart");
      toggle.type="button";
      toggle.setAttribute("aria-expanded","false");
      const viewport=make(frame,"div","");
      viewport.id="fw-chart-"+i;
      toggle.setAttribute("aria-controls",viewport.id);
      viewport.append(svg);
      toggle.onclick=()=>{
        const expanded=toggle.getAttribute("aria-expanded")!=="true";
        toggle.setAttribute("aria-expanded",String(expanded));
        toggle.textContent=expanded?"Fit chart to screen":"Enlarge chart";
        viewport.tabIndex=expanded?0:-1;
        viewport.scrollLeft=0;
      };
    });
  }
  if (daily) {
    // Keep the original cover for print. Use the actual story as the web heading.
    const cover=document.querySelector(".slide.cover");
    const title=cover?.querySelector("h1");
    const lead=cover?.querySelector(".mood");
    const date=cover?.querySelector(".date");
    const generic=title && /^(?:(Daily Market|Sunday Weekly|Weekly Market) Brief|Weekend Deep Dive)$/i.test(title.textContent.trim());
    if (date && title && (lead || !generic)) {
      const header=document.createElement("header");
      header.className="fw-story";
      header.hidden=true;
      const meta=make(header,"small",generic ? title.textContent : "Weekend Deep Dive");
      const [issueDate,...notes]=date.textContent.split(" · ");
      make(meta,"span",issueDate);
      if (notes.length) {
        const note=make(cover,"div",notes.join(" · "));
        note.className="fw-note";
        note.hidden=true;
      }
      const copy=(generic ? lead : title).cloneNode(true);
      copy.querySelectorAll("br").forEach(br=>br.replaceWith(" "));
      make(header,"h1",copy.textContent.trim().replace(/\s+/g," "));
      cover.prepend(header);
    }
    for (const kicker of document.querySelectorAll(".slide .kicker")) {
      if (!kicker.children.length) {
        const output=kicker.textContent.match(/\s*·\s*OUTPUT\s*\d+$/i);
        if (output) {
          kicker.textContent=kicker.textContent.slice(0,output.index);
          make(kicker,"span",output[0]).className="fw-print";
        }
      }
    }
  }
  headings.forEach((h,i)=>{
    if (!h.id) h.id = "fw-section-"+i;
    h.style.scrollMarginTop = "76px";
    if (location.hash === "#"+h.id) h.scrollIntoView();
  });
  const week = monday(current.date);
  // Pair distinct editorial products by week, never by publication day.
  const sunday = free.find(item=>item.week_id===week && item.type==="sunday");
  const report = paid.find(item=>item.week_id===week);
  const pairedMarket = marketReport && ["sector","cot"].map(key=>groups[key].find(item=>item.date===week));
  if ((pairedMarket && pairedMarket.every(Boolean)) || preview || (sunday && report && (current===sunday || current===report))) {
    const intro = document.createElement("fw-edition");
    intro.dataset.fw="edition";
    intro.style.cssText="display:block;width:100%;order:-9997";
    host.after(intro);
    const ui=intro.attachShadow({mode:"open"});
    ui.innerHTML=`
      <style>
        :host{font:400 17px/1.6 system-ui,sans-serif;color:var(--fw-copy)}
        *{box-sizing:border-box}
        section{max-width:816px;margin:auto;padding:28px 24px 12px}
        .preview{padding-bottom:48px}
        nav{display:flex;gap:24px;border-bottom:1px solid var(--fw-line)}
        a,button{display:inline-flex;align-items:center;justify-content:center;text-align:center;padding:11px 0;color:var(--fw-muted);text-decoration:none;font:600 16px/1.4 system-ui}
        a:hover{color:var(--fw-link)}
        a[aria-current]{color:var(--fw-heading);box-shadow:inset 0 -2px var(--fw-link)}
        article{padding-top:36px;font-size:18px;line-height:1.65}
        h1,h2{font-family:var(--fw-display);color:var(--fw-heading);line-height:1.2}
        h1{font-size:clamp(29px,3vw,42px);margin:12px 0 32px;text-wrap:balance;letter-spacing:-.02em}
        h2{font-size:22px;margin:0 0 14px}
        small{font-size:13px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:var(--fw-link)}
        ul{padding-inline-start:22px;margin:0}
        li{margin:.65rem 0;padding-left:4px}
        li::marker{color:var(--fw-link)}
        footer{background:var(--fw-panel);padding:26px;border-radius:14px;border:1px solid var(--fw-line);margin-top:36px;font-size:16px}
        footer p{margin:0 0 20px;max-width:60ch}
        button{cursor:pointer;border:none;background:var(--fw-link);color:var(--fw-page);padding:12px 18px;border-radius:9px}
        button:hover{text-decoration:underline}
        @media(max-width:540px){nav{gap:16px}a{font-size:14px}section{padding:12px 18px}article{padding-top:24px;font-size:17px}footer{padding:18px}h1{margin-bottom:24px}}
        @media print{nav,footer{display:none}}
      </style><section></section>`;
    const section=ui.querySelector("section");
    if (pairedMarket) {
      const tabs=make(section,"nav","");
      tabs.setAttribute("aria-label","Market reports for "+label(week));
      for (const [i,item] of pairedMarket.entries()) link(tabs,item,i?"COT positioning":"Sector report");
    } else if (sunday) {
      const tabs=make(section,"nav","");
      tabs.setAttribute("aria-label","Weekly editions");
      link(tabs,sunday,"Sunday Weekly");
      link(tabs,report,"Premium Research");
    }
    if (preview) {
      section.className="preview";
      const article=make(section,"article","");
      make(article,"small","Premium preview");
      make(article,"h1",current.headline || current.title);
      if (current.summary.length) {
        make(article,"h2","Key takeaways");
        const points=make(article,"ul","");
        current.summary.slice(0,2).forEach(point=>make(points,"li",point));
      }
      const gate=make(article,"footer","");
      make(gate,"h2","Full report with Premium");
      make(gate,"p","Explore market regimes, liquidity, risk scenarios and the weekly watchlist.");
      make(gate,"button","Switch to Premium →").onclick=()=>window.fwDemo.setAccess("premium");
    }
  }
  const related = [];
  for (const key of ["sector","cot","paid","free"]) {
    if (key===kind) continue;
    for (const item of groups[key]) {
      if (monday(item.date)===week) related.push([key,item]);
    }
  }
  function marketLink(list,k,item) {
    const snapshot = k==="cot" && item.summary?.[0]?.match(/Tuesday position snapshot: (\d{4}-\d{2}-\d{2})/);
    const text = k==="cot" && snapshot
      ? (item.badge ? item.badge+" · " : "")+"Positions as of "+fmt(snapshot[1])
      : item.title;
    link(list,item,names[k]+" · "+text);
  }
  function barometer(list) {
    make(list,"a","Market Barometer ↗").href=url("market/barometer.html");
  }
  function research(list) {
    if (related.some(([k])=>k!=="free")) make(list,"h3","Related reports");
    if (marketWeekLink) make(list,"a",marketWeekLink.textContent+" →").href=url("market/index.html?week="+week);
    let news = false;
    for (const [k,item] of related) {
      if (k==="paid") {
        link(list,item,(premium?"Premium Research":"Preview Premium Research")+" · "+item.headline);
        continue;
      }
      if (k==="free") {
        if (!news) make(list,"h3","News this week");
        news = true;
        link(list,item,fmt(item.date,{day:"numeric",month:"short"})+" · "+(item.headline || item.title));
        continue;
      }
      marketLink(list,k,item);
    }
  }
  {
    host.setAttribute("wide","");
    // A preview can be shorter than its sidebars. Stop both above the footer.
    const bottom = document.querySelector('[data-fw="footer"]');
    if (bottom) {
      function fitRails() {
        if (innerWidth < railWidth || innerHeight < 720) return;
        const height = Math.min(innerHeight - 76, bottom.getBoundingClientRect().top - host.getBoundingClientRect().top - 48);
        host.style.setProperty("--rail-height", Math.max(0,height)+"px");
      }
      addEventListener("scroll",fitRails,{passive:true});
      addEventListener("resize",fitRails);
      new ResizeObserver(fitRails).observe(document.body);
      fitRails();
    }
    const dates = make(shadow,"aside","");
    dates.className = "dates";
    const browse = make(dates,"div","");
    browse.className = "row";
    for (const id of ["older","newer"]) {
      const arrow = get("#"+id+" a");
      if (id==="newer") make(browse,"strong",label(current.date));
      if (arrow) browse.append(arrow.cloneNode(true));
      else make(browse,"span","").style.width = "40px";
    }
    calendar(make(dates,"div",""),true);
    if (!daily) {
      const month = dates.querySelector("select");
      const all = make(dates,"details","");
      all.className = "list";
      function nearby() {
        all.replaceChildren();
        const other = series.filter(w=>!inMonth(w,month.value));
        make(all,"summary","Other weeks ("+other.length+")");
        for (const w of other) link(all,w,label(w.date));
      }
      month.addEventListener("change",nearby);
      nearby();
    }
    const sections = make(shadow,"aside","");
    sections.className = "sections";
    const reports = make(sections,"div","");
    reports.className = "list";
    if (daily) {
      const weekly=make(dates,"div","");
      weekly.className="list";
      if (report && current!==sunday) {
        make(weekly,"h3","Research · "+fmt(week));
        link(weekly,report,premium?"Premium Research":"Premium Research · Preview");
      }
      const marketLinks=related.filter(([k])=>k!=="paid");
      make(reports,"h3","Market Overview");
      for (const [k,item] of marketLinks) marketLink(reports,k,item);
      barometer(reports);
    } else research(reports);
    if (!daily && !overview) {
      const back = make(dates,"a",kind==="paid"?"All Premium Research →":"All market weeks →");
      back.href = url(kind==="paid"?"news/index.html?type=paid":"market/index.html");
    }
    if (headings.length) {
      const toc = make(sections,"div","");
      toc.className = "list";
      make(toc,"h3","In this report");
      const links = headings.map(h=>{
        const a = make(toc,"a",h.innerText.trim());
        a.href = "#"+encodeURIComponent(h.id);
        return a;
      });
      const wide = matchMedia(railQuery);
      let active;
      function highlight() {
        if (!wide.matches) return;
        const i = headings.findLastIndex(h=>h.getBoundingClientRect().top<=150);
        if (active===links[i]) return;
        active?.removeAttribute("aria-current");
        active = links[i];
        if (active) {
          active.setAttribute("aria-current","location");
          if (!daily) return;
          if (active.offsetTop > sections.scrollTop + sections.clientHeight - active.offsetHeight ||
              active.offsetTop < sections.scrollTop) sections.scrollTop = active.offsetTop - sections.clientHeight/2;
        } else if (daily) sections.scrollTop = 0;
      }
      addEventListener("scroll",highlight,{passive:true});
      wide.addEventListener("change",highlight);
      highlight();
    }
  }
  if (!headings.length && !related.length) return;
  const contents = get("#contents");
  if (marketWeekLink) marketWeekLink.closest(".ctxs").remove();
  if (marketReport) {
    const links=document.querySelector('[data-fw="header"]').shadowRoot.querySelector(".ctxs");
    if (links && [...links.querySelectorAll("a")].every(a=>/All weeks|Premium Research/.test(a.textContent))) links.remove();
  }
  contents.hidden = false;
  contents.style.display = "";
  contents.textContent = !daily && related.length ? "This week" : headings.length ? "Contents" : "Related";
  contents.onclick = () => {
    body.innerHTML = '<div class="list"></div>';
    const list = get(".list");
    if (daily && headings.length) {
      const jump = make(list,"button","Related reports ↓");
      jump.onclick = () => list.querySelector("a[href]:not([href^=\"#\"])").scrollIntoView();
    }
    if (!daily && headings.length && related.length) {
      const jump = make(list,"button","Jump to contents ↓");
      jump.onclick = () => list.querySelector("h3:last-of-type").scrollIntoView();
    }
    if (!daily) research(list);
    if (marketReport) make(list,"a","All market weeks →").href=url("market/index.html");
    if (headings.length) make(list,"h3","In this report");
    headings.forEach(h=>{
      const a = make(list,"a",h.innerText.trim());
      a.href = "#"+encodeURIComponent(h.id);
      a.onclick = () => dialog.close();
    });
    if (daily) {
      research(list);
      barometer(list);
    }
    open("Explore this issue");
  };
})().catch(error=>console.warn("Issue navigation unavailable",error));
