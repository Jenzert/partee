// A host makes a round on a 360 px phone: few taps, «Beste lagbilde» on and locked, an own challenge kept, short text.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  let taps = 0; const tap = async s => { taps++; await p.click(s); await wait(500); };
  await p.goto(SITE); await wait(800);
  await tap("#new"); await p.fill("#in-area", "Grünerløkka, Oslo"); await tap("#manual");
  for (const bar of ["Schouskjelleren", "Café Sara", "Bar Boca"]) { await p.fill("#in-newhole", bar); await tap("#addhole button"); }
  // Own challenge on the first bar.
  await tap("[data-own][data-i='0']");
  const ta = p.locator("textarea[id$='-chtext-0'], input[id$='-chtext-0']").first();
  check(await ta.count() === 1, "«✏️ Egen» åpner et felt for egen utfordring");
  await ta.fill("Syng refrenget på en julesang før dere bestiller"); await ta.blur(); await wait(400);
  const done = p.locator("[data-edit]").first(); if (await done.isVisible().catch(() => false)) { const t = (await done.innerText()).trim(); if (/Ferdig|Lagre|OK/i.test(t)) await tap("[data-edit]"); }
  await tap("#tonext");
  const txt = await p.innerText("#app");
  const pic = await p.evaluate(() => { const row = [...document.querySelectorAll("#app .awp")].find(e => /Beste lagbilde/.test(e.textContent)); return { found: !!row, on: !!row && !row.classList.contains("off"), locked: !!row && row.tagName !== "BUTTON" && /Alltid med/i.test(row.textContent) }; });
  check(pic.found && pic.on && pic.locked, "«Beste lagbilde» er med og kan ikke slås av ved en feil");
  const note = (txt.match(/Lagbildet er alltid med[^\n]*/) || [""])[0];
  check(note && note.length <= 120, `forklaringen under kåringene er kort (${note.length} tegn): «${note}»`);
  check(!/eget lag teller ikke, og vinneren/.test(txt), "den gamle lange setningen er borte");
  await tap("#start");
  check(taps <= 9, `fra forsiden til lobbyen med tre barer og egen utfordring: ${taps} trykk`);
  const gid = await p.evaluate(() => data.G?.gid), meta = gid ? await fetch(`${DB}/games/${gid}/meta.json`).then(r => r.json()) : {};
  check(/julesang/.test(meta.holes?.[0]?.challenge?.text || ""), "den egne utfordringen er lagret på første bar");
  check((meta.awards || []).some(a => /lagbilde/i.test(a.title)), "«Beste lagbilde» er lagret med runden");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
