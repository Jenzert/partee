// Oppsett med VoiceOver: knappene på hver bar sier hvilken bar de gjelder, og antall hull leses opp når det endres.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  const tap = async s => { await p.click(s); await wait(500); };
  await p.goto(SITE); await wait(800); await tap("#new");
  await tap("#cplus"); await wait(200);
  check((await p.evaluate(() => document.getElementById("srlive")?.textContent) || "").startsWith("10 hull."), "«Flere hull» leser opp det nye antallet");
  await tap("#cminus"); await wait(200);
  check((await p.evaluate(() => document.getElementById("srlive")?.textContent) || "").startsWith("9 hull."), "«Færre hull» leser opp det nye antallet");
  await p.fill("#in-area", "Grünerløkka, Oslo"); await tap("#manual");
  for (const bar of ["Schouskjelleren Mikrobryggeri", "Café Sara", "Bar Boca"]) { await p.fill("#in-newhole", bar); await tap("#addhole button"); }
  const snap = await p.locator("#app").ariaSnapshot();
  check(/button "Flytt Café Sara opp"/.test(snap) && /button "Flytt Café Sara ned"/.test(snap), "flytteknappene sier hvilken bar");
  check(/button "Endre Bar Boca"/.test(snap), "«Endre» sier hvilken bar");
  check(/button "Ny utfordring på Café Sara"/.test(snap) && /button "Skriv egen utfordring på Bar Boca"/.test(snap), "utfordringsknappene sier hvilken bar");
  await p.getByRole("button", { name: "Endre Café Sara" }).click(); await wait(500);
  check(await p.getByRole("button", { name: "Ferdig med Café Sara" }).count() === 1, "når baren er åpen heter knappen «Ferdig med …»");
  check(await p.evaluate(() => document.documentElement.scrollWidth) <= 320, "ingen sidelengs rulling på 320 px");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
