// Slik Apple prøver appen: alene, i appen, på iPhone SE (375×667), uten posisjon og uten OpenStreetMap.
// Fra forsiden: alderssjekk, ny runde med barer lagt inn for hånd, én dommer fører for to spillere, tre hull og premieutdelingen.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.route(/nominatim|overpass|openstreetmap|photon|komoot/, r => r.abort());
  await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true }; navigator.geolocation.getCurrentPosition = (a, e) => setTimeout(() => e({ code: 1, message: "denied" }), 50); navigator.geolocation.watchPosition = (a, e) => { setTimeout(() => e({ code: 1 }), 50); return 1; }; });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  const txt = async () => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
  const tap = async (s, t = 400) => { await p.locator(s).first().click(); await wait(t); };
  await p.goto("http://localhost:8080/"); await wait(1200);
  await tap("#age18", 500); await tap("#new", 800);
  await p.fill("#in-area", "Grünerløkka"); await tap(".ctabar button", 2500);
  ok(/Fikk ikke kontakt med kartet.*legg inn barene selv/.test(await txt()), "uten OpenStreetMap: sier fra og peker på å legge inn barene selv");
  await tap("#manual", 700);
  for (const bar of ["Tilt", "Boca", "Kniven"]) { await p.fill("#in-newhole", bar); await tap("#addhole button", 300); }
  { const t = await txt(); ok(/Tilt/.test(t) && /Boca/.test(t) && /Kniven/.test(t), "tre barer lagt inn for hånd"); }
  await tap("#tonext", 900);
  await tap('[data-mode="ref"]', 500);
  ok(await p.evaluate(() => document.querySelector('[data-mode="ref"]').getAttribute("aria-pressed") === "true"), "velger at én dommer fører alt");
  await tap("#start", 1500);
  let t = await txt(); console.log("   etter start:", t.slice(0, 220));
  ok(/3 hull/.test(t), "runden er laget med de tre barene");
  for (const [n, tm] of [["Jens", "Bogey"], ["Kari", "Skum"]]) { await p.fill("#in-pname", n); await p.fill("#in-pteam", tm); await tap("#addp button[type=submit]", 600); }
  t = await txt(); ok(/Jens/.test(t) && /Kari/.test(t), "to spillere lagt til");
  console.log("   før runden:", t.slice(0, 300));
  const go = (await p.locator("#toref").innerText().catch(() => "")).trim();
  ok(/Start på hull 1: Tilt/.test(go), `med spillere inne viser knappen veien videre («${go}»)`);
  await tap("#toref", 900);
  for (let k = 0; k < 10 && await p.$(".countdown"); k++) { await p.locator(".countdown").click({ force: true }).catch(() => {}); await wait(600); }
  const tee = async () => { await wait(1600); for (let k = 0; k < 10; k++) { if (await p.$("#refnext") && !(await p.$("#sheetbg"))) return true; const g = p.locator("#teego"); if (await g.count()) await g.click().catch(() => {}); else if (await p.$("#arrived")) await p.click("#arrived").catch(() => {}); await wait(600); } return !!(await p.$("#refnext")); };
  for (let h = 0; h < 3; h++) {
    const ready = await tee(); if (!ready) { console.log("   står fast:", (await txt()).slice(0, 300)); }
    ok(ready, `hull ${h + 1}: dommeren kommer til føringen`);
    if (await p.$("#allpar")) await tap("#allpar", 400); else { await tap("[data-rs][data-d='1']", 300); }
    await tap("#refnext", 700);
  }
  const ps = await p.evaluate(() => data.G.players.map(x => Object.keys(x.scores || {}).length));
  ok(ps.every(n => n === 3), `begge har slurker på alle tre hull (${ps.join("/")})`);
  await wait(1500); let saw = 0;
  for (let k = 0; k < 30 && await p.$(".ceremony"); k++) { saw++; if (await p.$("#cerclose")) break; await p.locator(".ceremony").click({ force: true, position: { x: 187, y: 400 } }).catch(() => {}); await wait(600); }
  ok(saw > 0 && !!(await p.$("#cerclose")), "premieutdelingen kommer og går helt til vinneren");
  if (await p.$("#cerclose")) { await tap("#cerclose", 900); ok(/vant|Uavgjort/.test(await txt()), "tavla viser vinneren etterpå"); }
  ok(!errs.length, "ingen feil i appen underveis" + (errs.length ? ": " + errs[0] : ""));
  await b.close(); console.log(errs.length ? "ERR " + errs.join(" | ") : ""); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
