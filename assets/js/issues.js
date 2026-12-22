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
  const daily = kind === "free";
  const names = {overview:"Market overview",free:"News", paid:"Paid weekly", sector:"Sector report", cot:"COT positioning"};
  const day = iso => new Date(iso + "T12:00:00Z");
  const shift = (iso,n) => new Date(+day(iso)+n*86400000).toISOString().slice(0,10);
  const offset = iso => (day(iso).getUTCDay()+6)%7;
  const monday = iso => shift(iso,-offset(iso));
  const fmt = (iso,opts={day:"numeric",month:"short",year:"numeric"}) =>
    day(iso).toLocaleDateString("en-GB",{...opts,timeZone:"UTC"});
  const label = iso => daily ? fmt(iso) : fmt(iso,{day:"numeric",month:"short"})+" – "+fmt(shift(iso,4));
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
      .grid [aria-current],.list [aria-current]{background:var(--fw-heading);color:var(--fw-page)}
      .list a{display:block;padding:10px;text-align:left;border-bottom:1px solid var(--fw-line)}
      h3{margin:18px 0 6px;font-size:14px;color:var(--fw-muted)}
      .arrow{min-width:40px;padding:3px}
      .caption{color:var(--fw-muted);margin-right:12px}
      @media(max-width:680px){.caption{display:none}nav{gap:1px;font-size:14px}nav button{padding:5px}.arrow{min-width:32px}}
      @media(max-width:370px){nav{font-size:12px}dialog{padding:10px}}
      aside{display:none}
      @media(min-width:1880px) and (min-height:720px){
        :host([wide]) nav{display:none}
        aside{display:block;position:absolute;top:32px;width:280px;max-height:calc(100dvh - 76px);
          overflow:auto;scrollbar-width:thin;padding:0 6px}
        .dates{right:calc(50% + 632px)}
        .sections{left:calc(50% + 632px)}
        aside h3{margin:0 0 12px;color:var(--fw-muted);font-size:13px;text-transform:uppercase;letter-spacing:.07em}
        aside .list h3{margin-top:24px}
        aside .grid a{min-height:35px}
        aside .grid span{padding:7px 0}
        aside .list a{padding:10px 4px;font-size:14px}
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
    for (const m of new Set(series.map(i => i.date.slice(0,7)))) {
      month.add(new Option(fmt(m+"-01",{month:"long",year:"numeric"}),m));
    }
    month.value = current.date.slice(0,7);
    function draw() {
      const items = series.filter(i => i.date.startsWith(month.value));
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
        make(list,"h3",names[kind]+" by week");
        for (const item of items) link(list,item,label(item.date)+" · "+item.title);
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
  const headings = overview ? [] : [...document.querySelectorAll(".headline,h2")].filter(h=>h.textContent.trim() && h.getClientRects().length);
  headings.forEach((h,i)=>{
    if (!h.id) h.id = "fw-section-"+i;
    h.style.scrollMarginTop = "76px";
    if (location.hash === "#"+h.id) h.scrollIntoView();
  });
  const week = monday(current.date);
  const related = [];
  for (const key of ["sector","cot","paid","free"]) {
    if (key===kind) continue;
    for (const item of groups[key]) {
      if (monday(item.date)===week) related.push([key,item]);
    }
  }
  function research(list) {
    if (related.length) make(list,"h3","Same week · "+fmt(week));
    let news = false;
    for (const [k,item] of related) {
      if (k==="free") {
        if (!news) make(list,"h3","Financial News");
        news = true;
        link(list,item,fmt(item.date,{day:"numeric",month:"short"})+" · "+(item.headline || item.title));
        continue;
      }
      const snapshot = k==="cot" && item.summary?.[0]?.match(/Tuesday position snapshot: (\d{4}-\d{2}-\d{2})/);
      link(list,item,(k==="cot" ? item.title : (item.label || names[k])+" · "+(item.headline || item.title))+(snapshot ? " · Data as of "+fmt(snapshot[1]) : ""));
    }
  }
  {
    host.setAttribute("wide","");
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
      const all = make(dates,"div","");
      all.className = "list";
      function nearby() {
        all.replaceChildren();
        const other = series.filter(w=>!w.date.startsWith(month.value));
        make(all,"h3","Other weeks");
        for (const w of other) link(all,w,label(w.date));
      }
      month.addEventListener("change",nearby);
      nearby();
    }
    const sections = make(shadow,"aside","");
    sections.className = "sections";
    const reports = make(sections,"div","");
    reports.className = "list";
    research(reports);
    if (!daily && !overview) {
      const back = make(dates,"a","All market weeks →");
      back.href = url("market/index.html");
    }
    if (headings.length) {
      const toc = make(sections,"div","");
      toc.className = "list";
      make(toc,"h3","In this report");
      const links = headings.map(h=>{
        const a = make(toc,"a",h.textContent.trim());
        a.href = "#"+encodeURIComponent(h.id);
        return a;
      });
      const wide = matchMedia("(min-width:1880px) and (min-height:720px)");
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
  contents.hidden = false;
  contents.style.display = "";
  contents.textContent = !daily && related.length ? "This week" : headings.length ? "Contents" : "Related";
  contents.onclick = () => {
    body.innerHTML = '<div class="list"></div>';
    const list = get(".list");
    if (daily && headings.length && related.length) {
      const jump = make(list,"button","Related reports ↓");
      jump.onclick = () => list.querySelector("h3:last-of-type").scrollIntoView();
    }
    if (!daily) research(list);
    if (headings.length) make(list,"h3","In this report");
    headings.forEach(h=>{
      const a = make(list,"a",h.textContent.trim());
      a.href = "#"+encodeURIComponent(h.id);
      a.onclick = () => dialog.close();
    });
    if (daily) research(list);
    open("Explore this issue");
  };
})().catch(error=>console.warn("Issue navigation unavailable",error));
