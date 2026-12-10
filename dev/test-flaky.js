// Flaky and slow network in a team round (v453): sips typed while the net drops in and out land once, the pill comes and goes, nothing doubles.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const get = p => fetch(`${DB}/games/livexx/${p}.json`).then(r => r.json());
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  let slow = 0;
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.route(DB + "/**", async r => { if (slow && r.request().method() !== "GET") await new Promise(z => setTimeout(z, slow)); r.continue().catch(() => {}); });
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.livexx", '"t1"'); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-livexx"); await p.waitForTimeout(1500);
  const hole0 = (await get("teams/t1")).hole, par = (await get("meta/holes"))[hole0].par, feed0 = Object.keys(await get("feed") || {}).length;
  await p.click("#arrived"); await p.waitForTimeout(400);
  const tap = async (id, n) => { for (let k = 0; k < n; k++) { await p.click(`[data-rs="${id}"][data-d="1"]`); await p.waitForTimeout(120); } };
  // Out, in, out again while typing.
  await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event("offline"))); await tap("t1p0", 3); await p.waitForTimeout(600);
  const pillOn = await p.evaluate(() => !document.getElementById("netpill").hidden);
  await ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event("online"))); await p.waitForTimeout(300);
  await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event("offline"))); await tap("t1p1", 2);
  await ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event("online")));
  // Slow writes: each save takes 1.2 s; finish the hole twice in a hurry.
  slow = 1200; await p.click("#finish"); await p.waitForTimeout(150); await p.click("#finish").catch(() => {});
  await p.waitForTimeout(6000); slow = 0; await p.waitForTimeout(1500);
  const jens = await get("players/t1p0"), ola = await get("players/t1p1"), t1 = await get("teams/t1"), feed = Object.values(await get("feed") || {});
  check(pillOn, "«Mistet nettet» vises når nettet faller ut");
  check(jens.scores[hole0] === par + 2 && ola.scores[hole0] === par + 1, `slurkene kom fram nøyaktig én gang (Jens ${jens.scores[hole0]}, Ola ${ola.scores[hole0]}, par ${par})`);
  check(t1.hole === hole0 + 1, `laget gikk ett hull videre, ikke to (${hole0} → ${t1.hole})`);
  const fin = feed.filter(f => f.team === "t1" && f.at > Date.now() - 60000 && !/fikk|til |slo til/.test(f.text));
  check(fin.length === 1, `én melding om at hullet er ferdig (${fin.length})`);
  check(await p.evaluate(() => document.getElementById("netpill").hidden), "pillen er borte når nettet er tilbake");
  check(!Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem("pubgolf.outbox") || "{}"))).length, "ingenting venter igjen på telefonen");
  check(!errs.length, "ingen sidefeil" + (errs[0] ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
