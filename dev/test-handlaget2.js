// v614: håndlaget, runde 2. The finished board's buttons have line icons and no emoji, the winner heading stands
// upright, the green cards are flat (no argyle) and the code tiles are not tilted.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const EMO = /\p{Extended_Pictographic}/u;
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Pils 0,5", par: 3 }));
  await put("games/hand2", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 9e6, endedAt: Date.now() - 6e4, holes },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 3, done: true, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 3, done: true, joinedAt: 2 } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1, scores: { 0: 2, 1: 2, 2: 3 } }, p3: { name: "Ola", tid: "t2", joinedAt: 3, scores: { 0: 4, 1: 3, 2: 4 } } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.hand2", '"t1"'); localStorage.setItem("pubgolf.cer.hand2", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-hand2"); await p.reload(); await wait(2200); await p.keyboard.press("Escape"); await wait(300);
  if (await p.locator('[data-tab="board"]').count()) { await p.click('[data-tab="board"]'); await wait(1200); }
  const r = await p.evaluate(() => {
    const ids = ["shareresult", "sharetext", "replaycer", "rematch"].map(id => document.getElementById(id)).filter(Boolean);
    const w = document.querySelector(".winner h1");
    return { n: ids.length, texts: ids.map(e => e.textContent), icons: ids.map(e => getComputedStyle(e, "::before").maskImage || getComputedStyle(e, "::before").webkitMaskImage),
      wi: w && getComputedStyle(w).fontStyle, wbg: document.querySelector(".winner") && getComputedStyle(document.querySelector(".winner")).backgroundImage };
  });
  check(r.n === 4, "tavla har knappene for å dele, kopiere, se premieutdelingen og revansj: " + r.n);
  check(r.texts.every(t => !EMO.test(t)), "ingen emoji i knappene: " + r.texts.join(" | "));
  check(r.icons.every(i => /url\(/.test(i || "")), "hver knapp har et strektegnet ikon");
  check(r.wi === "normal", "vinneroverskriften står rett, ikke i kursiv");
  check(!/gradient/.test(r.wbg || ""), "vinnerkortet er flatt grønt uten rutemønster");
  await p.click('[data-tab="teams"]').catch(() => {}); await wait(1000);
  const tilt = await p.evaluate(() => [...document.querySelectorAll(".codetiles span")].map(s => getComputedStyle(s).transform));
  check(tilt.length > 0 && tilt.every(t => t === "none"), "kodebokstavene står rett: " + tilt.length);
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  await b.close(); process.exit(fails ? 1 : 0);
})();
