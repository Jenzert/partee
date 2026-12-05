// Bytt bar: first tap picks a bar, second tap swaps it for every team.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const holes = [["Schouskjelleren", 59.9225, 10.7590], ["Café Sara", 59.9235, 10.7580], ["Tilt", 59.9245, 10.7570]].map(([name, lat, lon]) => ({ name, lat, lon, drink: "Pils 0,5", par: 3, challenge: { type: "bar", text: "Skål med bartenderen." } }));
  await put("games/swapxx", { meta: { name: "Fredagsgolf", area: "Grünerløkka", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 300000, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, done: false, holeAt: Date.now() - 300000 } }, players: { p1: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: {}, pen: {}, ch: {} } } });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.route("**overpass**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ elements: [{ type: "node", lat: 59.9228, lon: 10.7595, tags: { name: "Bar Boca", amenity: "bar" } }, { type: "node", lat: 59.9221, lon: 10.7601, tags: { name: "Hytta", amenity: "pub" } }] }) }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.team.swapxx", '"t1"'); localStorage.setItem("pubgolf.tip", "true"); });
  const errors = []; const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
  await p.goto("http://localhost:8080/#g-swapxx"); await p.waitForTimeout(1500);
  await p.click("#swapbar"); await p.waitForTimeout(1500);
  await p.locator("[data-nb]").first().click(); await p.waitForTimeout(300);
  const name1 = (await (await fetch(DB + "/games/swapxx/meta/holes/0/name.json")).json());
  check(name1 === "Schouskjelleren", "første trykk bytter ikke baren");
  check((await p.locator("[data-nb].armed .chip").textContent()).includes("for alle"), "første trykk ber om bekreftelse");
  await p.locator("[data-nb]").first().click(); await p.waitForTimeout(1200);
  const name2 = (await (await fetch(DB + "/games/swapxx/meta/holes/0/name.json")).json());
  check(name2 === "Bar Boca", "andre trykk bytter baren for alle: " + name2);
  console.log("errors:", errors.length ? errors.join("\n") : "none");
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
