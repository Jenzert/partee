const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SHOTS = __dirname + "/shots/";
const errors = [], wait = ms => new Promise(r => setTimeout(r, ms));
async function phone(browser, name, { config = null, artifact = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  // The end-of-round ceremony is covered by test-refnight; here it would only cover the buttons this test presses.
  await ctx.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith("pubgolf.cer.") ? "true" : g.call(this, k); }; });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: config ? `window.PARTEE_CONFIG={firebaseUrl:"${config}"}` : "window.PARTEE_CONFIG={}" }));
  await ctx.route("**/qrcode-generator/**", r => r.fulfill({ path: __dirname + "/../vendor/qrcode.js", contentType: "text/javascript" }));
  await ctx.route("https://nominatim.openstreetmap.org/**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify([{ lat: "59.9225", lon: "10.7590", display_name: "Grünerløkka" }]) }));
  await ctx.route("https://overpass-api.de/**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ elements: [
    { type: "node", lat: 59.9230, lon: 10.7580, tags: { amenity: "pub", name: "Nordover" } },
    { type: "node", lat: 59.9221, lon: 10.7601, tags: { amenity: "bar", name: "Bar Boca", "addr:street": "Thorvald Meyers gate", "addr:housenumber": "30" } },
    { type: "way", center: { lat: 59.9199, lon: 10.7570 }, tags: { amenity: "pub", name: "Schouskjelleren", microbrewery: "yes" } },
    { type: "node", lat: 59.9240, lon: 10.7620, tags: { amenity: "bar", name: "Tilt" } },
    { type: "node", lat: 59.9210, lon: 10.7540, tags: { amenity: "biergarten", name: "Parkteatret" } },
    { type: "node", lat: 59.9250, lon: 10.7560, tags: { amenity: "pub", name: "Hendrix Ibsen" } },
    { type: "node", lat: 59.9251, lon: 10.7561, tags: { amenity: "pub" } } ] }) }));
  const page = await ctx.newPage();
  page.on("console", m => { if (m.type() === "error" && !/CHUNKED|INTERNET_DISCONNECTED/.test(m.text())) errors.push(name + ": " + m.text()); });
  page.on("pageerror", e => errors.push(name + " PAGEERROR: " + e.message));
  return page;
}
const shot = async (p, n, full) => { await wait(450); await p.screenshot({ path: SHOTS + n + ".png", fullPage: !!full }); };
const scoreAll = async p => { const n = await p.locator("[data-rs][data-d='1']").count(); for (let k = 0; k < n; k++) await p.locator("[data-rs][data-d='1']").nth(k).click(); };
const check = (cond, msg) => { if (!cond) { errors.push("CHECK FAILED: " + msg); console.log("✗", msg); } else console.log("✓", msg); };
const tee = async p => { await new Promise(r => setTimeout(r, 1800)); const g = p.locator("#teego"); if (await g.count()) await g.click(); await new Promise(r => setTimeout(r, 350)); };
(async () => {
  await fetch(DB + "/__reset");
  const browser = await chromium.launch();
  // A: inside claude.ai (stubbed runtime): Claude suggests the route, referee game
  const a = await phone(browser, "artifact");
  await a.goto("http://localhost:8081/test.html"); await wait(600);
  await a.click("#new"); await a.fill("#in-area", "Grünerløkka"); await a.click("#suggest"); await wait(300); await shot(a, "20-suggest-busy");
  await wait(1400); await shot(a, "21-suggested-route");
  check(await a.locator(".note.hole").count() === 5, "Claude-forslag gir 5 barer");
  await a.click("#tonext");
  check(await a.locator("[data-mode=teams][aria-pressed=true]").count() === 1, "lagmodus er standard med live-lagring");
  await a.click("[data-mode=ref]");
  for (const [n, t] of [["Jens", "Bogeybanden"], ["Ola", "Bogeybanden"], ["Kari", "Skumtoppene"]]) { await a.fill("#in-pname", n); await a.fill("#in-pteam", t); await a.click("#addp button[type=submit]"); }
  await shot(a, "22-ref-setup");
  await a.click("#start"); await wait(700); await shot(a, "23-ref-hole1");
  for (let h = 0; h < 5; h++) { await scoreAll(a); await a.click("#refnext"); await wait(400); if (h === 0) { await wait(1500); await shot(a, "23b-ref-tee"); } await tee(a); if (h === 0) await shot(a, "23c-ref-hole2"); }
  await wait(800); await shot(a, "24-ref-board", true);
  check((await a.locator(".winner").count()) === 1, "dommerrunde ender med vinner");
  await a.setViewportSize({ width: 360, height: 780 });
  await a.click("[data-tab=players]").catch(() => {}); await wait(500); await shot(a, "24b-ref-players");
  const rb = a.locator("[data-rules]"); if (await rb.count()) { await rb.first().click(); await wait(500); await shot(a, "24c-rules"); await a.click("#sheetclose"); }
  await a.setViewportSize({ width: 390, height: 844 });
  // A2: team game in the artifact, one phone
  await a.click("#barback"); await wait(300); await a.click("#new"); await a.click("#manual");
  for (const bar of ["Nordover", "Tilt", "Parkteatret"]) { await a.fill("#in-newhole", bar); await a.click("#addhole button"); }
  await a.click("#tonext"); await a.click("#start"); await wait(500);
  await a.fill("#in-tname", "Ølbirdiene"); await a.fill("#in-pn", "Jens"); await a.click("#joinform button[type=submit]"); await wait(400);
  await a.click("#startgame"); await wait(150); if (await a.locator("#startgame[data-armed]").count()) await a.click("#startgame"); await wait(4500);
  check(await a.locator(".refrow").count() === 1, "lagmodus i Claude: laget fører hull 1");
  await scoreAll(a); await a.click("#finish"); await wait(800); await tee(a);
  check((await a.locator(".refhead .holeno b").textContent()).trim() === "2", "lagmodus i Claude: videre til hull 2");

  // B: hosted without Firebase config: one phone, teams mode disabled
  const b = await phone(browser, "local");
  await b.goto("http://localhost:8080/"); await wait(500); await shot(b, "25-local-home");
  await b.click("#new"); await b.click("#manual"); await b.fill("#in-newhole", "Tilt"); await b.click("#addhole button"); await b.click("#tonext");
  check(await b.locator("[data-mode=teams]").isDisabled(), "uten nett-synk er lagmodus av");
  await shot(b, "26-local-mode");
  await b.fill("#in-pname", "Ola"); await b.click("#addp button[type=submit]"); await b.click("#start"); await wait(500);
  await scoreAll(b); await b.click("#refnext"); await wait(600); await tee(b);
  check(await b.locator(".winner").count() === 1, "lokal dommerrunde fungerer");

  // C: hosted with Firebase: OpenStreetMap suggestions, late joiner, dropped connection
  const c = await phone(browser, "host", { config: DB }), d = await phone(browser, "late", { config: DB });
  await c.goto("http://localhost:8080/"); await c.click("#new"); await c.fill("#in-area", "Grünerløkka"); await c.click("#cminus"); await c.click("#cminus"); await c.click("#cminus"); await c.click("#cminus"); // 5 holes
  await c.click("#suggest"); await wait(800); await shot(c, "27-osm-route");
  check(await c.locator(".note.hole").count() === 5, "OpenStreetMap gir 5 barer");
  check((await c.locator(".note.hole .order strong").first().textContent()).length > 3, "drikke satt per bar");
  await c.click("#tonext"); await c.click("#start"); await wait(500);
  await c.fill("#in-tname", "Verten"); await c.fill("#in-pn", "Jens"); await c.click("#joinform button[type=submit]"); await wait(300);
  await c.click("#startgame"); await wait(150); if (await c.locator("#startgame[data-armed]").count()) await c.click("#startgame"); await wait(4300);
  await scoreAll(c); await c.click("#finish"); await wait(500); await tee(c);
  const code = await c.evaluate(() => location.hash.slice(3));
  await d.goto("http://localhost:8080/#g-" + code); await wait(800); await shot(d, "28-late-join");
  check(await d.locator("#joinform").count() === 1, "sen deltaker ser bli-med-skjema");
  await d.fill("#in-tname", "Sene Svaner"); await d.fill("#in-pn", "Mia"); await d.click("#joinform button[type=submit]"); await wait(600);
  check((await d.locator(".refhead .holeno b").textContent()).trim() === "1", "sen deltaker starter på hull 1");
  await fetch(DB + "/__kill"); await wait(400);
  await scoreAll(c); await c.click("#finish"); await wait(3800);
  await shot(d, "29-after-reconnect");
  check((await d.locator(".other").textContent()).includes("hull 3"), "sen deltaker ser at verten er på hull 3 etter brudd");
  // offline at the bar: score while offline, comes through when the signal is back
  await d.context().setOffline(true); await wait(300);
  await d.locator("[data-rs][data-d='1']").first().click(); await wait(1500);
  check(await d.locator("#netpill").isVisible(), "viser at nettet er borte"); await shot(d, "29-offline");
  await d.context().setOffline(false); await wait(6000);
  const dump = JSON.parse(await (await fetch(DB + "/__dump")).text());
  const mia = Object.values(dump.games[code].players).find(p => p.name === "Mia");
  check(mia.scores && (mia.scores[0] || mia.scores["0"]), "slurken fra offline-mobilen kom fram etterpå: " + JSON.stringify(mia.scores));
  await shot(d, "30-back-online");
  // the phone dies while offline: the slurk waits in localStorage and is sent the next time the app opens
  const before = +(mia.scores[0] ?? mia.scores["0"]);
  await d.context().setOffline(true); await wait(300);
  await d.locator("[data-rs][data-d='1']").first().click(); await wait(800);
  const gameUrl = d.url(), dctx = d.context(); await d.close();
  await dctx.setOffline(false);
  const d2 = await dctx.newPage(); await d2.goto(gameUrl); await wait(5000);
  const dump2 = JSON.parse(await (await fetch(DB + "/__dump")).text());
  const mia2 = Object.values(dump2.games[code].players).find(p => p.name === "Mia");
  check(+(mia2.scores[0] ?? mia2.scores["0"]) === before + 1, "slurken overlevde at appen ble lukket uten nett: " + JSON.stringify(mia2.scores));
  check(!(await d2.evaluate(() => localStorage.getItem("pubgolf.outbox"))), "køen er tom når alt er sendt");
  console.log("errors:", errors.length ? errors.join("\n") : "none");
  await browser.close();
})().catch(e => { console.error(e); console.log("errors:", errors.join("\n")); process.exit(1); });
