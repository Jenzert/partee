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
  // The host's phone is gone and the last team went quiet 40 minutes ago: a finished team may end the round.
  await put("games/stuckx", { meta: { name: "Stille", area: "Oslo", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 7200000, host: "someoneelse" },
    teams: { t1: { name: "Ferdige", emoji: "🐺", hole: 2, done: true }, t2: { name: "Borte", emoji: "🦥", hole: 1, done: false, holeAt: Date.now() - 40 * 60000 } },
    players: { p1: { name: "Jens", tid: "t1", team: "Ferdige", scores: {0:3,1:2,2:3}, pen: {}, ch: {} }, p2: { name: "Ola", tid: "t2", team: "Borte", scores: {0:3}, pen: {}, ch: {} } } });
  await p.evaluate(() => { localStorage.setItem("pubgolf.team.stuckx", '"t1"'); localStorage.setItem("pubgolf.cer.stuckx", "true"); });
  await p.goto("http://localhost:8080/#g-stuckx"); await p.reload(); await p.waitForTimeout(1500);
  await p.locator(".tabs button:nth-child(2)").click(); await p.waitForTimeout(800);
  console.log((await p.locator("#endgame").count() ? "✓ " : "✗ ") + "ferdig lag kan avslutte når resten har vært stille i 30 min");
  await p.click("#endgame"); await p.click("#endgame"); await p.waitForTimeout(1500);
  const st2 = await (await fetch(DB + "/games/stuckx/meta/status.json")).json();
  console.log((st2 === "done" ? "✓ " : "✗ ") + "runden ble avsluttet: " + st2);
  console.log("errors:", errors.length ? errors.join("\n") : "none");
  await b.close();
})();
