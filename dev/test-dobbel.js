// Two teams finish a hole in the same second on bad networks: slow writes, a double tap, one phone dropping out and back.
// Scores, the paper and the board must end up right, once each.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/games/dobbel/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const sc = { t1: [[2, 3, 3], [3, 2, 3]], t2: [[3, 3, 3], [4, 3, 3]] };
  const teams = {}, players = {};
  for (const [tid, name, emoji] of [["t1", "Bogeybanden", "🐸"], ["t2", "Skumtoppene", "🦊"]]) {
    teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 0, holeAt: Date.now() - 600e3 };
    sc[tid].forEach((s, k) => { players[`${tid}p${k}`] = { name: (tid === "t1" ? ["Jens", "Ola"] : ["Kari", "Siri"])[k], tid, team: name, scores: { 0: s[0], 1: s[1], 2: s[2] }, joinedAt: 1 + k }; });
  }
  await put("games/dobbel", { meta: { name: "Dobbel", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 900e3, current: 0, host: "hostdev", awards: [] }, teams, players });
  const b = await chromium.launch(), errs = [];
  const phone = async (dev, tid, delay) => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.route(DB + "/**", async r => { if (r.request().method() !== "GET") await wait(delay()); r.continue().catch(() => {}); });
    await ctx.addInitScript(([d, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); localStorage.setItem("pubgolf.team.dobbel", JSON.stringify(t)); }, [dev, tid]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-dobbel"); await wait(1500); return { p, ctx };
  };
  let slow1 = 1500, slow2 = 400;
  const A = await phone("dA", "t1", () => slow1), B = await phone("dB", "t2", () => slow2);
  // 1. Both finish hole 1 at once; team 1 taps twice on a slow net.
  await Promise.all([A.p.dblclick("#finish").catch(() => {}), B.p.click("#finish").catch(() => {})]);
  await wait(4000);
  let t = await get("teams");
  check(t.t1.hole === 1 && t.t2.hole === 1, `begge lag står på hull 2 (lag 1: ${t.t1.hole + 1}, lag 2: ${t.t2.hole + 1}), dobbeltrykket hoppet ikke over et hull`);
  // 2. Team 1 loses the net, finishes hole 2 offline, and comes back while team 2 finishes the same hole.
  const onHole = async X => { for (let k = 0; k < 10; k++) { if (await X.p.$("#sheetbg")) { await X.p.click("#teego").catch(() => X.p.keyboard.press("Escape")); await wait(600); continue; } if (await X.p.$("#arrived")) { await X.p.click("#arrived"); await wait(500); continue; } if (await X.p.$("#finish")) return; await wait(500); } };
  await wait(1500); await onHole(A); await onHole(B);
  await A.ctx.setOffline(true); await A.p.evaluate(() => window.dispatchEvent(new Event("offline")));
  await A.p.click("#finish").catch(() => {}); await wait(300); await B.p.click("#finish").catch(() => {}); await wait(1200);
  await A.ctx.setOffline(false); await A.p.evaluate(() => window.dispatchEvent(new Event("online"))); await wait(5000);
  t = await get("teams");
  check(t.t1.hole === 2 && t.t2.hole === 2, `etter gjenoppkoblingen står begge på hull 3 (lag 1: ${t.t1.hole + 1}, lag 2: ${t.t2.hole + 1})`);
  const ps = await get("players");
  check(Object.entries(ps).every(([id, p]) => { const [tid, k] = [id.slice(0, 2), +id.slice(3)]; return sc[tid][k].every((s, i) => p.scores[i] === s); }), "ingen slurker ble endret av trykkene");
  // 3. The paper: one post per team per hole, nothing doubled.
  const feed = Object.values(await get("feed") || {});
  const onces = feed.filter(f => f.once).map(f => f.once), dupT = feed.map(f => f.text).filter((x, i, a) => a.indexOf(x) !== i);
  check(new Set(onces).size === onces.length, "ingen hull-saker lagret to ganger i databasen: " + onces.join(", "));
  check(["t1:0", "t2:0", "t1:1", "t2:1"].every(k => onces.includes(k)), "avisa har én sak for hvert lag på hvert av de to hullene");
  check(!dupT.length, "ingen like saker i avisa " + dupT.join(" | "));
  // 4. Both phones agree on who leads, and the board shows the same order as the numbers.
  for (const X of [A, B]) { if (await X.p.$("#sheetbg")) { await X.p.click("#teego").catch(() => X.p.keyboard.press("Escape")); await wait(600); } await X.p.click('[data-tab="board"]'); }
  await wait(1500);
  const order = await Promise.all([A, B].map(X => X.p.evaluate(() => [...document.querySelectorAll("[data-fk^='t:']")].map(e => e.dataset.fk).join(","))));
  check(order[0] && order[0] === order[1], `begge mobilene viser samme rekkefølge på tavla (${order.join(" / ")})`);
  const shown = await Promise.all([A, B].map(X => X.p.evaluate(() => [...document.querySelectorAll(".fitem")].map(e => e.querySelector(".grow")?.textContent).filter(Boolean))));
  check(shown.every(s => new Set(s).size === s.length), "ingen like saker i avisa på skjermen");
  check(!errs.length, "ingen feil i konsollen " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
