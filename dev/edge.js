// Edge cases: 18 holes, 10 teams with long names. Screenshots to dev/shots/edge-*.png
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
(async () => {
  const holes = Array.from({ length: 18 }, (_, i) => ({ name: ["Schouskjelleren", "Café Sara", "Tilt", "Bar Boca", "Hytta", "Parkteatret Bar"][i % 6] + (i >= 6 ? " " + (1 + Math.floor(i / 6)) : ""), drink: "Pils 0,5", par: 2 + (i % 3), lat: 59.92 + i * 0.001, lon: 10.75 + i * 0.001, challenge: { type: i % 2 ? "vei" : "bar", text: "Skål med bartenderen." } }));
  const em = ["🐸", "🦊", "🐝", "🦀", "🐯", "🦉", "🐳", "🦄", "🐧", "🦖"];
  const names = ["Bogeybanden", "Skumtoppene med veldig langt navn", "Hole in Wine", "De som alltid kommer for sent", "Tiger", "Uglene fra Ullevål og omegn", "Hvalen", "Enhjørningene", "Pingvinene på tur", "Dinosaurene"];
  const teams = {}, players = {};
  names.forEach((n, k) => { const hole = (k * 2) % 18; teams["t" + k] = { name: n, emoji: em[k], hole, done: false, holeAt: Date.now() - 600000, ready: true };
    ["Anne-Marie Johannessen", "Ola", "Kari"].slice(0, 1 + (k % 3)).forEach((pn, j) => { const sc = {}; for (let h = 0; h < hole; h++) sc[h] = 2 + ((h + j + k) % 3); players[`p${k}_${j}`] = { name: pn + (j ? "" : ""), tid: "t" + k, team: n, scores: sc, pen: {}, ch: {} }; }); });
  await put("games/edgexx", { meta: { name: "Den store julebordsrunden på Grünerløkka", area: "Grünerløkka", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3 * 3600e3, host: "x" }, teams, players });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.team.edgexx", '"t3"'); localStorage.setItem("pubgolf.tip", "true"); });
  const p = await ctx.newPage(); const errors = []; p.on("pageerror", e => errors.push(e.message));
  await p.goto("http://localhost:8080/#g-edgexx"); await p.waitForTimeout(1500);
  for (const [k, n] of [[1, "team"], [2, "board"], [3, "route"], [4, "teams"]]) { await p.locator(".tabs button:nth-child(" + k + ")").click(); await p.waitForTimeout(900); await p.screenshot({ path: __dirname + "/shots/edge-" + n + ".png", fullPage: true }); }
  const wide = await p.evaluate(() => document.documentElement.scrollWidth); console.log("scrollWidth", wide, "errors:", errors.length ? errors : "none");
  await b.close();
})();
