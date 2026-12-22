/* Loaded on the first search. Build from the same manifests as the section pages. */
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const longDate = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Match calendar dates as a unit so "12 Dec" never picks up a percentage
// or a chapter number paired with an unrelated date.
function calendarDate(input) {
  const iso = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const local = input.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?$/);
  const named = input.match(/^(\d{1,2})\s+([a-z]{3,})(?:\s+(\d{4}))?$/i);
  if (!iso && !local && !named) return null;
  let [day, month, year] = iso ? [iso[3], iso[2], iso[1]] : (local || named).slice(1);
  if (named) {
    const months = "january february march april may june july august september october november december".split(" ");
    const at = months.findIndex(m => m.startsWith(month.toLowerCase()));
    if (at < 0) return null;
    month = String(at + 1);
  }
  return (year || "") + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0");
}

export async function buildSearch(root, nav) {
  const sources = ["news-free", "news-paid", "market-weeks", "literacy", "learn", "companies"];
  const [free, paid, weeks, chapters, assets, companies] = await Promise.all(sources.map(async name => {
    const response = await fetch(root + "data/" + name + ".json", {cache: "no-cache"});
    if (!response.ok) throw new Error(name + ": " + response.status);
    return response.json();
  }));

  const items = [];
  function add(title, kind, url, date, ...keywords) {
    if (!url) return;
    const day = date && new Date(date + "T12:00:00");
    const displayDate = day ? shortDate.format(day) : "";
    const dates = day ? [date, displayDate, longDate.format(day)] : [];
    const text = normalize([title, kind, ...dates, ...keywords.flat()].join(" "));
    items.push({title, kind, url, date, displayDate, text, name: normalize(title)});
  }

  add("Home", "Section", "index.html", null, "Finaware");
  nav.forEach(([slug, name]) => add(name, "Section", slug + "/index.html"));
  const sections = items.slice();
  for (const n of free.concat(paid)) {
    const kind = n.type === "paid" ? (document.documentElement.dataset.access === "premium" ? "Premium Research" : "Premium Research · Preview") : n.label + " brief";
    add(n.headline || n.title, kind, n.url, n.date, n.title, n.summary, "news", n.type === "paid" ? "paid weekly" : "free");
    if (n.period_end) {
      const item = items.at(-1);
      item.displayDate = shortDate.formatRange(new Date(n.date+"T12:00:00"),new Date(n.period_end+"T12:00:00"));
      item.coverage = [];
      for (let d = Date.parse(n.date); d <= Date.parse(n.period_end); d += 86400000) {
        item.coverage.push(new Date(d).toISOString().slice(0,10));
      }
    }
  }
  for (const week of weeks) {
    for (const key of ["sector", "cot"]) {
      const report = week[key];
      if (!report) continue;
      // COT titles refer to the Tuesday snapshot, while URLs use the week's Monday.
      const snapshot = key === "cot" && report.title.match(/(\d{1,2} [A-Za-z]+ \d{4})/);
      const date = snapshot ? calendarDate(snapshot[1]) : week.date;
      add(report.title || report.summary[0], key === "cot" ? "COT report" : "Sector report",
        report.url, date, report.summary, report.badge, "market weekly", week.date);
    }
  }
  const recent = items.slice(sections.length).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  add("Market’s Barometer", "Market", "market/barometer.html", null, "financial stress indicator");
  add("My Money Rulebook", "Literacy", "literacy/rulebook.html", null, "final simulator");
  for (const ch of chapters) {
    const title = (ch.bonus ? "Bonus" : "Chapter " + ch.number) + " · " + ch.title;
    add(title, "Literacy lesson", ch.lesson, null, ch.theme, ch.posts);
    add(title, "Literacy simulator", ch.simulator, null, ch.theme, ch.posts);
  }
  for (const a of assets) {
    add(a.name, "Lessons", a.lessons, null, a.description, "learning hub");
    add(a.name, "Simulator", a.simulator, null, a.description, "learning hub");
  }
  for (const c of companies) {
    add(c.ticker + " · " + c.name, "Company", c.url, c.newest, c.sector);
    for (const a of c.analyses) {
      add(c.ticker + " · " + a.title, "Company analysis", a.url, a.date, c.name, c.sector, a.summary);
    }
  }

  return function search(input) {
    const phrase = normalize(input);
    if (!phrase) return sections.concat(recent);
    const date = calendarDate(input.trim());
    if (date) return items.filter(item => item.date?.endsWith(date) || item.coverage?.some(d=>d.endsWith(date)));
    if (phrase === "cot") return items.filter(item => item.kind === "COT report");
    const words = phrase.split(" ");
    const hits = [];
    for (const item of items) {
      if (!words.every(word => item.text.includes(word))) continue;
      let score = item.name === phrase ? 60 : item.name.startsWith(phrase + " ") ? 30 : 0;
      if (item.kind === "Company" || item.kind === "Section") score += 5;
      const titleWords = item.name.split(" ");
      for (const word of words) {
        if (titleWords.includes(word)) score += 8;
        else if (item.name.includes(word) || item.kind.toLowerCase().includes(word)) score += 4;
        else if ((" " + item.text + " ").includes(" " + word + " ")) score += 2;
      }
      hits.push({item, score});
    }
    hits.sort((a, b) => b.score - a.score || (b.item.date || "").localeCompare(a.item.date || ""));
    return hits.slice(0, 60).map(hit => hit.item);
  };
}
