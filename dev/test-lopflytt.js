// «Løpet» when a team moves on (v543): the label names the bar, lights up gold, and the dot just left pops green. Calm with reduced motion.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now();
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Himkok", "Lorry", "Schouskjelleren Mikrobryggeri"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  const put = () => fetch(`${DB}/games/lopfx.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 2 }, t3: { name: "Par-tyene med veldig langt navn", emoji: "🐙", joinedAt: 3, hole: 6, done: true } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4, 2: 3 }, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4, 1: 3 }, joinedAt: 3 }, d: { name: "Kari", tid: "t3", team: "Par-tyene med veldig langt navn", scores: { 0: 3, 1: 3, 2: 2, 3: 3, 4: 3 }, joinedAt: 4 } } }) });
  const b = await chromium.launch(), errs = [];
  const open = async (vw, reduce) => {
    await put();
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team.lopfx", JSON.stringify("t1")); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-lopfx"); await p.waitForTimeout(1200);
    await p.evaluate(() => { view.tab = "board"; rerender(); }); await p.waitForTimeout(700);
    return { p, ctx };
  };
  const lane = (p, k) => p.evaluate(k => { const l = document.querySelectorAll(".race .lane")[k], h = l.querySelector(".lhole"), n = l.querySelector(".lname strong"); const past = [...l.querySelectorAll(".track i.past")];
    return { txt: h.textContent, moved: h.classList.contains("moved"), anim: getComputedStyle(h).animationName, dot: past.length ? past[past.length - 1].classList.contains("moved") : false, dotAnim: past.length ? getComputedStyle(past[past.length - 1]).animationName : "", hr: h.getBoundingClientRect().left, nr: n.getBoundingClientRect().right, nw: n.getBoundingClientRect().width, over: h.scrollWidth > h.clientWidth + 1 }; }, k);
  let { p, ctx } = await open(375);
  let l = await lane(p, 1);
  check(l.txt === "Hull 3 · Bar Boca", "banen sier hull og bar: " + l.txt);
  check((await lane(p, 2)).txt === "I mål 🏁", "laget i mål: «I mål 🏁»");
  check(!l.moved, "ingen lys før noe skjer");
  await fetch(`${DB}/games/lopfx/teams/t2/hole.json`, { method: "PUT", body: "3" });
  await p.waitForFunction(() => /Himkok/.test(document.querySelectorAll(".race .lane")[1].querySelector(".lhole").textContent), null, { timeout: 6000 }).catch(() => {});
  await p.waitForTimeout(150);
  l = await lane(p, 1);
  check(l.txt === "Hull 4 · Himkok", "etter flytt: «Hull 4 · Himkok»");
  check(l.moved && l.anim === "lholelit", "merkelappen lyser opp når laget går videre");
  check(l.dot && l.dotAnim === "dotpop", "prikken laget forlot spretter grønt");
  check(!(await lane(p, 0)).moved, "de andre banene lyser ikke");
  await ctx.close();
  ({ p, ctx } = await open(320));
  for (const k of [0, 1]) { l = await lane(p, k); check(l.hr >= l.nr - 1 && l.nw > 60, `320 px: lagnavn og hull på bane ${k + 1} overlapper ikke`); }
  await ctx.close();
  ({ p, ctx } = await open(375, true));
  await fetch(`${DB}/games/lopfx/teams/t2/hole.json`, { method: "PUT", body: "3" });
  await p.waitForFunction(() => /Himkok/.test(document.querySelectorAll(".race .lane")[1].querySelector(".lhole").textContent), null, { timeout: 6000 }).catch(() => {});
  await p.waitForTimeout(150);
  l = await lane(p, 1);
  check(l.txt === "Hull 4 · Himkok" && l.anim === "none" && l.dotAnim === "none", "redusert bevegelse: teksten oppdateres uten animasjon");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
