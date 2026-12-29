// v629: a finished round can send its route to other groups. The board has «Utfordre andre på ruta», the result text
// carries the link, and #rute-<kode> opens the same bars, drinks and pars as a new round, with the record to beat in the lobby.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = [["Schouskjelleren", "Husets IPA", 3, 59.92, 10.76], ["Bar Boca", "Margarita", 2, 59.921, 10.757], ["Café Sara", "Pils 0,5", 3, 59.915, 10.755], ["Tilt", "Pils 0,4", 2, 59.917, 10.759]]
    .map(([name, drink, par, lat, lon]) => ({ name, drink, par, lat, lon, challenge: { type: "bar", text: "Hemmelig utfordring" } }));
  const teams = { t1: { name: "Skumtoppene", emoji: "🦊", hole: 3, done: true, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 3, done: true, joinedAt: 2 } };
  const players = { p1: { name: "Jens", tid: "t1", joinedAt: 1, scores: { 0: 2, 1: 2, 2: 2, 3: 1 } }, p2: { name: "Ola", tid: "t2", joinedAt: 3, scores: { 0: 3, 1: 3, 2: 3, 3: 3 } } };
  await put("games/rut1", { meta: { name: "Fredagsgolf", area: "Grünerløkka", host: "me", mode: "teams", status: "done", createdAt: 1, startedAt: Date.now() - 9e6, endedAt: Date.now() - 20 * 60000, holes, awards: [] }, teams, players });
  const b = await chromium.launch();
  const mk = async dev => { const ctx = await b.newContext({ viewport: { width: +process.env.VW || 360, height: 780 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(d => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); localStorage.setItem("pubgolf.team.rut1", '"t1"'); localStorage.setItem("pubgolf.cer.rut1", "true"); }, dev);
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); return p; };
  const p = await mk("me");
  await p.goto(SITE + "#g-rut1"); await wait(1800);
  if (await p.locator('[data-tab="board"]').count()) { await p.click('[data-tab="board"]'); await wait(1800); }
  check(await p.locator("#rbshare").count() === 1, "topplista har «Utfordre andre på ruta»");
  await p.evaluate(() => { navigator.share = undefined; });
  await p.click("#rbshare"); await wait(600);
  const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  check(/#rute-rut1/.test(clip) && /Rekorden på ruta vår er/.test(clip) && /Schouskjelleren → Bar Boca/.test(clip), "lenken og rekorden blir kopiert: " + clip.replace(/\n/g, " | ").slice(0, 120));
  const txt = await p.evaluate(() => resultText(data.G));
  check(/Spill samme rute og prøv å slå oss: .*#rute-rut1/.test(txt), "resultatteksten har lenken til ruta");
  // someone else opens the link
  const q = await mk("other");
  await q.goto(SITE + "#rute-rut1"); await wait(2200);
  const d = await q.evaluate(() => draft && { step: draft.step, holes: draft.holes.map(h => [h.name, h.drink, h.par, h.lat].join(":")), ch: draft.holes.map(h => h.challenge?.text) });
  check(d && d.step === 2 && d.holes.join("|") === holes.map(h => [h.name, h.drink, h.par, h.lat].join(":")).join("|"), "lenken åpner samme barer, drinker og par: " + JSON.stringify(d?.holes));
  check(d && !d.ch.includes("Hemmelig utfordring"), "utfordringene trekkes på nytt");
  check(!/#rute-/.test(await q.evaluate(() => location.hash)), "lenken blir ikke liggende i adressefeltet");
  check(/Samme barer, drinker og par/.test(await q.locator("#app").textContent()), "det står at ruta er den de fikk tilsendt");
  // v630: in the app a link opens the web page, so a link pasted into the code field starts the route too (it used to be cut at 40 signs)
  const a = await mk("apper"); await a.goto(SITE); await wait(1200);
  await a.fill("#in-code", "https://jenzert.github.io/partee/#rute-rut1"); await a.press("#in-code", "Enter"); await wait(1800);
  check(await a.evaluate(() => view.name === "create" && draft?.holes?.length === 4), "en lenke limt inn i kodefeltet åpner ruta");
  await a.goto(SITE); await wait(1000); await a.fill("#in-code", "https://jenzert.github.io/partee/#g-rut1"); await a.press("#in-code", "Enter"); await wait(1500);
  check(await a.evaluate(() => view.name === "game" && view.gid === "rut1"), "en rundelenke limt inn i kodefeltet blir ikke kuttet");
  // a bar swapped mid-round (closed) keeps the round on the route's list
  const k1 = await q.evaluate(() => routeKey(draft.holes));
  const k2 = await q.evaluate(() => routeKey(draft.holes.map((h, i) => i === 1 ? { ...h, name: "Nabobaren", was: h.name } : h)));
  check(k1 === k2, "en bar som byttes fordi den er stengt, holder runden på samme toppliste");
  // v631: the app gets links from Safari's banner (app-argument) or partee://, at launch and while open
  const nat = async launch => { const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(u => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"native"');
      window.Capacitor = { isNativePlatform: () => true, Plugins: { App: { addListener: (n, f) => { if (n === "appUrlOpen") window.__urlOpen = f; return Promise.resolve({ remove() {} }); }, getLaunchUrl: () => Promise.resolve(u ? { url: u } : undefined) } } }; }, launch);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); return p; };
  const n1 = await nat("https://jenzert.github.io/partee/#rute-rut1"); await n1.goto(SITE); await wait(2000);
  check(await n1.evaluate(() => view.name === "create" && draft?.holes?.length === 4), "appen åpnet fra en rutelenke starter ruta");
  // v635: on a cold start iOS hands the same link to both getLaunchUrl and appUrlOpen; the route opens once
  const twice = await n1.evaluate(async () => { let n = 0; const o = window.playRoute; window.playRoute = g => { n++; }; window.__urlOpen({ url: "https://jenzert.github.io/partee/#rute-rut1" }); await new Promise(r => setTimeout(r, 200)); window.playRoute = o; return n; });
  check(twice === 0, "samme lenke to ganger ved oppstart åpner ruta bare én gang");
  const n2 = await nat(""); await n2.goto(SITE); await wait(1200);
  await n2.evaluate(() => window.__urlOpen({ url: "https://jenzert.github.io/partee/#g-rut1" })); await wait(1500);
  check(await n2.evaluate(() => view.name === "game" && view.gid === "rut1"), "en rundelenke åpner runden mens appen er åpen");
  await n2.evaluate(() => window.__urlOpen({ url: "partee://rute/rut1" })); await wait(1500);
  check(await n2.evaluate(() => view.name === "create" && draft?.holes?.length === 4), "partee://rute/… åpner ruta");
  const meta = await q.evaluate(() => document.querySelector('meta[name="apple-itunes-app"]')?.content);
  check(meta === "app-id=6849183759, app-argument=http://localhost:8080/#rute-rut1", "Safari-banneret får med lenken til appen: " + meta);
  // a broken link says so
  const r = await mk("third"); await r.goto(SITE + "#rute-zzzz9"); await wait(1800);
  check(/Fant ikke ruta/.test(await r.locator("#toast").textContent().catch(() => "")) && await r.evaluate(() => view.name) === "home", "en død lenke sier fra og blir på forsiden");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
