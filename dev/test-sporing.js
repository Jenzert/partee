// v622: anonym aktivitet og feillogg. Appen teller åpninger, brukere og hva som skjer i en runde, og sender feil,
// uten runde-koder, navn eller enhetsnummer. Lokalt er sporingen av; testen slår den på med partee.track=1.
// Med EMU=http://127.0.0.1:9100 sendes alt videre til Firebase-emulatoren, så reglene i database.rules.json prøves ekte.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", EMU = process.env.EMU, NS = "?ns=demo-partee-default-rtdb";
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  await fetch(`${DB}/games/sporx.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Sporingsrunden", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "annen" } }) });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  const stats = [], errors = [], denied = [];
  await ctx.route(/\/(stats|errors)\.json/, async r => {
    const req = r.request(), body = JSON.parse(req.postData() || "null");
    (req.url().includes("/stats.json") ? stats : errors).push(body);
    if (!EMU) return r.fulfill({ status: 200, body: "{}" });
    const res = await fetch(EMU + new URL(req.url()).pathname + NS, { method: req.method(), body: req.postData() });
    if (!res.ok) denied.push(req.url() + " " + res.status + " " + req.postData());
    r.fulfill({ status: res.status, body: await res.text() });
  });
  await ctx.addInitScript(() => { localStorage.setItem("partee.track", "1"); localStorage.setItem("pubgolf.tip", "true"); });
  const p = await ctx.newPage(), pageErr = []; p.on("pageerror", e => pageErr.push(e.message));
  await p.goto("http://localhost:8080/"); await wait(5000);
  const keys = () => stats.flatMap(s => Object.keys(s || {}));
  const day = await p.evaluate(() => { const d = new Date(), z = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; });
  ok(keys().includes(`d/${day}/apnet`), "åpning telles");
  ok(keys().includes(`d/${day}/brukere`) && keys().includes(`d/${day}/brukere_web`) && keys().some(k => /^w\/\d{4}-W\d\d\/brukere$/.test(k)) && keys().some(k => /^m\/\d{4}-\d\d\/brukere$/.test(k)), "unik bruker i dag, denne uka og denne måneden");
  ok(keys().includes(`d/${day}/nye`), "ny bruker telles første gang");
  ok(keys().some(k => /\/t\d\d$/.test(k)), "time på døgnet telles");
  ok(stats.every(s => Object.values(s).every(v => v[".sv"]?.increment >= 1 && v[".sv"].increment <= 50)), "bare tellere, aldri annet innhold");
  ok(!JSON.stringify(stats).includes(await p.evaluate(() => DEV)), "enhetsnummeret sendes ikke");
  // Same day again: not a new unique user.
  stats.length = 0; await p.reload(); await wait(5000);
  ok(keys().includes(`d/${day}/apnet`) && !keys().includes(`d/${day}/brukere`) && !keys().includes(`d/${day}/nye`), "ny åpning samme dag: ikke en ny bruker");
  // Join a team in a lobby: team and players are counted.
  stats.length = 0;
  await p.goto("http://localhost:8080/#g-sporx"); await wait(1500);
  await p.fill("#in-tname", "Testlaget"); await p.locator("[data-emo]").nth(1).click();
  for (const n of ["Kari", "Ola"]) { await p.fill("#in-pn", n); await p.click("#addpn"); }
  await p.click("#joinform button[type=submit]"); await wait(5000);
  ok(keys().includes(`d/${day}/lag_laget`) && stats.some(x => x[`d/${day}/spillere`]?.[".sv"]?.increment === 2), "nytt lag og to spillere telles");
  // Errors: a thrown error and a failed promise are reported once, with version and platform, without the round code.
  await p.evaluate(() => { setTimeout(() => { throw new Error("Testfeil i #g-sporx"); }); setTimeout(() => { throw new Error("Testfeil i #g-sporx"); }, 10); Promise.reject(new Error("Løfte brutt")); });
  await wait(5000);
  const e1 = errors.find(e => /Testfeil/.test(e.msg));
  ok(!!e1 && e1.kind === "js" && e1.v === "v622" && e1.plat === "web" && e1.line > 0, `feil meldes med versjon og plattform (${e1 && e1.msg})`);
  ok(errors.filter(e => /Testfeil/.test(e.msg)).length === 1, "samme feil meldes bare én gang");
  ok(!JSON.stringify(errors).includes("sporx"), "runde-koden er fjernet fra feilen");
  ok(errors.some(e => e.kind === "promise" && /Løfte brutt/.test(e.msg)), "brutte løfter meldes også");
  ok(keys().includes(`d/${day}/feil`), "feil telles per dag");
  // Going to the background sends what is waiting at once.
  stats.length = 0;
  await p.evaluate(() => { track("testhendelse"); Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); dispatchEvent(new Event("visibilitychange")); });
  await wait(600);
  ok(keys().includes(`d/${day}/testhendelse`), "sendes med en gang når appen legges bort");
  if (EMU) ok(!denied.length, "Firebase-reglene godtar alt appen sender" + (denied.length ? ": " + denied.join(" | ") : ""));
  ok(!pageErr.filter(m => !/Testfeil|Løfte brutt/.test(m)).length, "ingen andre feil på siden" + (pageErr.length ? ` (${pageErr.join("; ")})` : ""));
  await ctx.close();
  // Off by default in local development: nothing is sent.
  const c2 = await b.newContext(); await c2.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  let sent = 0; await c2.route(/\/(stats|errors)\.json/, r => { sent++; r.fulfill({ status: 200, body: "{}" }); });
  const p2 = await c2.newPage(); await p2.goto("http://localhost:8080/"); await wait(5000);
  ok(!sent, "av som standard på localhost");
  await b.close();
  console.log(fails ? `${fails} feilet` : "alt ok"); process.exit(fails ? 1 : 0);
})();
