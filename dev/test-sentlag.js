// A guest opening the link mid-round (v541): the claim list shows each team's progress as hole ticks, and the note says where the others are.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now(), VW = +process.env.VW || 375;
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok", "Lorry", "Schouskjelleren"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const game = (teams) => ({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] }, teams,
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4, 2: 3 }, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4 }, joinedAt: 3 }, d: { name: "Kari", tid: "t3", team: "Par-tyene", scores: { 0: 3, 1: 3, 2: 2, 3: 3, 4: 3, 5: 3 }, joinedAt: 4 } } });
  await fetch(`${DB}/games/sentx.json`, { method: "PUT", body: JSON.stringify(game({ t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 1 }, t3: { name: "Par-tyene", emoji: "🐙", joinedAt: 3, hole: 6, done: true } })) });
  await fetch(`${DB}/games/sentz.json`, { method: "PUT", body: JSON.stringify(game({ t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 2 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 2 } })) });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, reduce) => {
    const ctx = await b.newContext({ viewport: { width: VW, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("guestdev")); localStorage.setItem("pubgolf.age18", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1400);
    return { p, ctx };
  };
  let { p, ctx } = await open("sentx");
  const rows = await p.$$eval("[data-claim]", bs => bs.map(b => { const t = b.querySelector(".clmtrack"); return { id: b.dataset.claim, n: t ? t.children.length : 0, on: t ? t.querySelectorAll(".on").length : -1, now: t ? t.querySelectorAll(".now").length : -1, hidden: t?.getAttribute("aria-hidden"), w: t?.getBoundingClientRect().width || 0, name: b.innerText }; }));
  const r = id => rows.find(x => x.id === id) || {};
  check(rows.length === 3 && rows.every(x => x.n === 6), "hvert lag i lista har seks hullstreker");
  check(r("t1").on === 3 && r("t1").now === 1, "Bogeybanden på hull 4: tre fylte og én nå");
  check(r("t2").on === 1 && r("t2").now === 1, "Slurkene på hull 2: én fylt og én nå");
  check(r("t3").on === 6 && r("t3").now === 0, "laget i mål har alle streker fylt");
  check(rows.every(x => x.hidden === "true"), "strekene er skjult for skjermleser (teksten sier hullet)");
  check(new Set(rows.map(x => Math.round(x.w))).size === 1 && r("t1").w > 80, "strekene er like brede på alle lag");
  const note = await p.$eval(".latenote", e => e.textContent);
  check(/De andre er på hull 2–4 av 6, og 1 er i mål\./.test(note) && /starter på hull 1/.test(note), "teksten sier hvor de andre er: " + note);
  const anim = await p.$eval(".clmtrack i.now", e => getComputedStyle(e).animationName);
  check(anim === "clmnow", "nå-streken blinker rolig med bevegelse på");
  const fit = await p.$$eval("[data-claim]", bs => bs.every(b => { const t = b.querySelector(".clmtrack").getBoundingClientRect(), c = b.querySelector(".chip").getBoundingClientRect(); return t.right <= c.left + 1 || t.top >= c.bottom; }));
  check(fit, "strekene kolliderer ikke med «Det er oss»");
  await ctx.close();
  ({ p, ctx } = await open("sentx", true));
  check(await p.$eval(".clmtrack i.now", e => getComputedStyle(e).animationName) === "none", "redusert bevegelse: ingen blinking");
  await ctx.close();
  ({ p, ctx } = await open("sentz"));
  check(/De andre er på hull 3 av 6\./.test(await p.$eval(".latenote", e => e.textContent)), "alle på samme hull: «hull 3 av 6»");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
