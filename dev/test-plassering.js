// Forsiden husker hvordan laget gjorde det: «Dere vant!» i gull, «Dere ble nr. 2 av 3» med medalje og vinneren under. Medaljen spretter inn én gang, og står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {};
  [["t1", "Bogeybanden", "🐸", [2, 2]], ["t2", "Skumtoppene", "🦊", [3, 2]], ["t3", "Birdiebrødrene", "🐦", [4, 3]]].forEach(([tid, name, emoji, sc], k) => { teams[tid] = { name, emoji, joinedAt: k, ready: true, hole: 1, done: true }; players[tid + "p"] = { name: "Spiller " + k, tid, team: name, scores: { 0: sc[0], 1: sc[1] }, joinedAt: k }; });
  await put("games/plasx", { meta: { name: "Fredagsgolf", createdAt: Date.now() - 7200e3, holes, mode: "teams", status: "done", startedAt: Date.now() - 7200e3, endedAt: Date.now() - 3600e3, host: "x" }, teams, players });
  const b = await chromium.launch(), errs = [];
  const home = async (rm, init) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(init); return ctx;
  };
  // 1. Opening a finished round as team 2 stores the place, and the home list shows it.
  for (const [tid, want] of [["t2", /^🥈Dere ble nr\. 2 av 3Vinner: 🐸 Bogeybanden$/], ["t1", /^🏆Dere vant!$/]]) {
    const ctx = await home("reduce", () => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.cer.plasx", "true"); });
    await ctx.addInitScript(t => localStorage.setItem("pubgolf.team.plasx", JSON.stringify(t)), tid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-plasx"); await wait(1800);
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem("pubgolf.mine") || "[]").find(g => g.id === "plasx"));
    check(st && st.pl === (tid === "t1" ? 1 : 2) && st.of === 3, `${tid}: runden husker plassen (${st && st.pl} av ${st && st.of})`);
    await p.goto("http://localhost:8080/"); await wait(1500);
    const t = await p.evaluate(() => { const e = document.querySelector('[data-open="plasx"] .gme'); return e ? { txt: e.textContent, gold: e.classList.contains("gold") } : null; });
    check(t && want.test(t.txt), `${tid}: forsiden sier «${t && t.txt}»`);
    check(t && t.gold === (tid === "t1"), `${tid}: ${tid === "t1" ? "seieren er i gull" : "andreplass er ikke i gull"}`);
    if (tid === "t2") { const snap = await p.locator('[data-open="plasx"]').ariaSnapshot(); check(/Dere ble nr\. 2 av 3/.test(snap) && !/🥈/.test(snap), "skjermleser får plassen uten medaljen"); }
    await ctx.close();
  }
  // 2. Seeded list: shared win, fifth place (no medal), referee round (old winner line), and the pop.
  for (const rm of ["no-preference", "reduce"]) {
    const ctx = await home(rm, () => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.mine", JSON.stringify([
      { id: "aaaaa", name: "Delt", n: 6, createdAt: Date.now() - 86400e3, mode: "teams", st: "done", win: "Delt seier", pl: 1, of: 4 },
      { id: "bbbbb", name: "Femte", n: 6, createdAt: Date.now() - 86400e3 * 2, mode: "teams", st: "done", win: "🐝 Hole in Wine", pl: 5, of: 6 },
      { id: "ccccc", name: "Dommer", n: 6, createdAt: Date.now() - 86400e3 * 3, mode: "ref", st: "done", win: "Kari" },
      { id: "ddddd", name: "Gammel", n: 6, createdAt: Date.now() - 86400e3 * 4, mode: "teams", st: "done", win: "🦊 Skumtoppene" }])); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(150);
    const a = await p.evaluate(() => { const i = document.querySelector('[data-open="aaaaa"] .gme i'); return i ? getComputedStyle(i).animationName : "?"; });
    await wait(1400);
    const r = await p.evaluate(() => { const q = id => document.querySelector(`[data-open="${id}"] .gwin`); return { a: q("aaaaa")?.textContent, b: q("bbbbb")?.textContent, bi: !!document.querySelector('[data-open="bbbbb"] .gme i'), c: q("ccccc")?.textContent, cme: q("ccccc")?.classList.contains("gme"), d: q("ddddd")?.textContent, sw: document.documentElement.scrollWidth }; });
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    check(r.a === "🏆Dere delte seieren", `${tg}: delt seier sier «${r.a}»`);
    check(r.b === "Dere ble nr. 5 av 6Vinner: 🐝 Hole in Wine" && !r.bi, `${tg}: femteplass uten medalje («${r.b}»)`);
    check(r.c === "🏆 Kari" && !r.cme, `${tg}: dommerrunde viser vinneren som før`);
    check(r.d === "🏆 🦊 Skumtoppene", `${tg}: eldre runde uten plass viser vinneren som før`);
    check(rm === "reduce" ? a === "none" : a === "gmepop", `${tg}: medaljen ${rm === "reduce" ? "står stille" : "spretter inn"} (${a})`);
    check(r.sw <= 375, `${tg}: ingen sidelengs rulling`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
