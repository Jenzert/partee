// A team with no players must not hold the round back: the last real team to finish ends it.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
(async () => {
  const holes = [["A",3],["B",2],["C",3]].map(([name,par]) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål." } }));
  await put("games/soloxx", { meta: { name: "Alene", area: "Oslo", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 600000, host: "x" },
    teams: { t1: { name: "Ensomme ulver", emoji: "🐺", hole: 2, done: false, times: {0: 600000, 1: 700000} }, t2: { name: "Tomt lag", emoji: "👻", hole: 0, done: false } },
    players: { p1: { name: "Jens", tid: "t1", team: "Ensomme ulver", scores: {0:3,1:2}, pen: {}, ch: {} } } });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.team.soloxx", '"t1"'); localStorage.setItem("pubgolf.tip", "true"); });
  const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
  await p.goto("http://localhost:8080/#g-soloxx"); await p.waitForTimeout(1500);
  await p.screenshot({ path: "dev/shots/solo-team.png", fullPage: true });
  await p.locator("[data-rs][data-d='1']").first().click(); await p.waitForTimeout(300);
  await p.click("#finish"); await p.waitForTimeout(400); if (await p.locator("#finish").count()) await p.click("#finish"); await p.waitForTimeout(5000);
  await p.screenshot({ path: "dev/shots/solo-end.png" });
  await p.mouse.click(195, 400); await p.waitForTimeout(3000);
  await p.screenshot({ path: "dev/shots/solo-board.png", fullPage: true });
  const st = await (await fetch(DB + "/games/soloxx/meta/status.json")).json();
  console.log((st === "done" ? "✓ " : "✗ ") + "runden avsluttes selv om et lag er tomt: " + st);
  console.log("errors:", errors.length ? errors.join("\n") : "none");
  await b.close();
})();
