// Fra premieutdelingen til tavla: vinnerkortet får sitt eget øyeblikk. «Ferdig spilt» stemples ned, et gullglimt går over kortet én gang, og maskoten hopper. Med redusert bevegelse står alt stille, og glimtet ligger aldri over kortet etterpå.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {};
  [["t1", "Bogeybanden", "🐸", [2, 2]], ["t2", "Skumtoppene", "🦊", [3, 2]], ["t3", "Birdiebrødrene", "🐦", [3, 3]]].forEach(([tid, name, emoji, sc], k) => { teams[tid] = { name, emoji, joinedAt: k, ready: true, hole: 1, done: true }; players[tid + "p"] = { name: "Spiller " + k, tid, team: name, scores: { 0: sc[0], 1: sc[1] }, joinedAt: k }; });
  await put("games/glimtx", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, endedAt: Date.now(), host: "hostdev" }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const rm of ["no-preference", "reduce"]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.glimtx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-glimtx");
    await p.waitForSelector(".ceremony", { timeout: 15000 }); await p.click(".ceremony"); await p.waitForSelector("#cerclose"); await wait(500);
    await p.click("#cerclose");
    const st = () => p.evaluate(() => { const w = document.querySelector(".winner"); if (!w) return null; const a = getComputedStyle(w, "::after"), t = getComputedStyle(w.querySelector(".tag")), m = getComputedStyle(w.querySelector(".mascot"));
      return { from: document.getElementById("app").classList.contains("fromcer"), tag: t.animationName, tagOp: +t.opacity, sheen: a.animationName, sheenOp: +a.opacity, pe: a.pointerEvents, masc: m.animationName }; });
    const tag = rm === "reduce" ? "rolig" : "bevegelse";
    await wait(300); const e = await st();
    check(e, `${tag}: tavla med vinnerkortet vises etter premieutdelingen`);
    if (!e) { await ctx.close(); continue; }
    if (rm === "reduce") {
      check(e.tag === "none" && e.sheen === "none" && e.masc !== "wcheers", `${tag}: ingen stempel, glimt eller hopp`);
      check(e.sheenOp === 0 && e.tagOp === 1, `${tag}: merkelappen står der og glimtet er usynlig`);
    } else {
      check(e.from && e.tag === "wtagstamp", `${tag}: «Ferdig spilt» stemples ned`);
      check(e.tagOp < 0.5, `${tag}: merkelappen venter til kortet har landet`);
      check(e.sheen === "wsheen" && e.pe === "none", `${tag}: gullglimtet går over kortet uten å stjele trykk`);
      check(e.masc === "wcheers", `${tag}: maskoten hopper`);
      const mid = []; for (let i = 0; i < 12; i++) { await wait(100); mid.push(await st()); }
      check(mid.some(s => s.sheenOp > 0.5), `${tag}: glimtet er synlig underveis`);
      check(mid.some(s => s.tagOp > 0.95), `${tag}: merkelappen er helt synlig etter stempelet`);
    }
    await wait(2200); const z = await st();
    check(!z.from && z.sheenOp === 0 && z.tagOp === 1, `${tag}: etterpå er glimtet borte og merkelappen står stille`);
    check(z.masc === "bob" || rm === "reduce", `${tag}: maskoten vugger videre som før (${z.masc})`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
