// v613: håndlaget. The hero says the rules in one handwritten sentence instead of a three-box grid; the hole's buttons
// carry line icons instead of emoji; the clock chip has no ⏱ in its words; section heads have a plain note under them, not spaced
// capitals; and a long bar name still sits on one line at 360 px with the printed slab face.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const EMO = /\p{Extended_Pictographic}/u;
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Pils 0,5", par: 3 }));
  await put("games/hand1", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 6e5, holes },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, ready: true } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t1", joinedAt: 2 }, p3: { name: "Ola", tid: "t2", joinedAt: 3 } } });
  const b = await chromium.launch();
  const W = +process.env.VW || 375;
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.hand1", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE); await wait(1500);
  check(await p.locator(".homehero .how").count() === 0, "forsiden har ikke lenger tre bokser med 1, 2, 3");
  const how = await p.locator(".homehero .howline").textContent().catch(() => "");
  check(/Én bar er ett hull, hvert lag fører på sin mobil, og færrest slurker vinner\./.test(how), "reglene står i én setning: " + how);
  const est = await p.evaluate(() => getComputedStyle(document.querySelector(".homehero .est")).textTransform);
  check(est === "none", "overlinja står med vanlige bokstaver, ikke sperrede versaler");
  if (SHOT) await p.screenshot({ path: SHOT + "/handlaget-forside.png" });
  await p.goto(SITE + "#g-hand1"); await p.reload(); await wait(2000);
  const chips = await p.evaluate(() => [...document.querySelectorAll(".hchips .clock, #holecam, #whoorders, #duelbtn, #swapbar")].map(c => ({ id: c.id || c.className, t: c.textContent, ic: getComputedStyle(c, "::before").maskImage || getComputedStyle(c, "::before").webkitMaskImage })));
  check(chips.length >= 4, "hullet har knappene sine: " + chips.map(c => c.t).join(" | "));
  check(chips.every(c => !EMO.test(c.t)), "ingen emoji i knappeteksten");
  check(chips.every(c => /url\(/.test(c.ic || "")), "hver knapp har et strektegnet ikon");
  check(/^\d+ min her$|^Nettopp kommet$/.test(chips.find(c => /clock/.test(c.id))?.t || ""), "klokka sier bare tida");
  const h2 = await p.evaluate(() => { const h = document.querySelector(".refhead h2"), r = h.getBoundingClientRect(); return { lines: Math.round(r.height / parseFloat(getComputedStyle(h).lineHeight)), fs: parseFloat(getComputedStyle(h).fontSize) }; });
  check(h2.lines === 1 && h2.fs >= 17, "«Schouskjelleren» står på én linje: " + JSON.stringify(h2));
  const lbl = await p.evaluate(() => { const s = document.querySelector(".lbl-row>span:not(.chip)"); const c = getComputedStyle(s); return { tt: c.textTransform, ff: c.fontFamily }; });
  check(lbl.tt === "none" && !/Gochi Hand/.test(lbl.ff), "notatet ved overskriften står i vanlig skrift: " + JSON.stringify(lbl));
  const pos = await p.evaluate(() => { const r = document.querySelector(".lbl-row"), h = r.querySelector("strong").getBoundingClientRect(), s = r.querySelector(":scope>span:not(.chip)").getBoundingClientRect(); return { below: s.top >= h.bottom - 2, left: Math.abs(s.left - h.left) < 2, tilt: getComputedStyle(r.querySelector(":scope>span:not(.chip)")).transform }; });
  check(pos.below && pos.left && pos.tilt === "none", "notatet står rett under overskriften, venstrejustert og rett: " + JSON.stringify(pos));
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  if (SHOT) await p.screenshot({ path: SHOT + "/handlaget-hull.png" });
  await b.close(); process.exit(fails ? 1 : 0);
})();
