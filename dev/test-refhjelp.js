// Dommermodus for en som aldri har sett appen: på første hull forklarer én linje +, ★ og ⚑, og første + gir par slik linja sier.
// Linja forsvinner når noen er ført, og kommer ikke på de neste hullene.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].map(([name, par]) => ({ name, par, drink: "Pils" }));
  await fetch(DB + "/games/refhj.json", { method: "PUT", body: JSON.stringify({ meta: { name: "Runden", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), host: "refdev", current: 0 }, players: { p0: { name: "Jens", team: "Bogey", scores: {}, joinedAt: 0 }, p1: { name: "Kari", team: "Skum", scores: {}, joinedAt: 1 } } }) });
  const b = await chromium.launch(), W = +(process.env.VW || 375);
  const ctx = await b.newContext({ viewport: { width: W, height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.dev", '"refdev"'); localStorage.setItem("pubgolf.age18", "true"); });
  const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-refhj"); await wait(2200);
  const tee = async () => { await wait(1500); for (let k = 0; k < 8 && !(await p.$("#refnext") && !(await p.$("#sheetbg"))); k++) { const g = p.locator("#teego"); if (await g.count()) await g.click().catch(() => {}); await wait(600); } };
  await tee();
  const h = await p.evaluate(() => { const e = document.querySelector(".refhint"); return e && { t: e.innerText.replace(/\s+/g, " "), w: e.scrollWidth <= e.clientWidth + 1 }; });
  ok(h && /setter par \(3\)/.test(h.t) && /én over/.test(h.t) && /utfordringen/.test(h.t) && /straff/.test(h.t), `første hull forklarer knappene («${h?.t}»)`);
  ok(h && h.w, "forklaringen får plass");
  await p.locator("[data-rs=p0][data-d='1']").click(); await wait(700);
  const s0 = await p.evaluate(() => data.G.players.find(x => x.id === "p0").scores[0]);
  ok(s0 === 3, `første + gir par, slik linja sier (${s0})`);
  ok(!(await p.$(".refhint")), "linja forsvinner når noen er ført");
  if (await p.$("#allpar")) await p.click("#allpar"); else await p.locator("[data-rs=p1][data-d='1']").click(); await wait(400);
  await p.click("#refnext"); await wait(700); await tee();
  ok(!(await p.$(".refhint")), "hull 2 har ingen forklaring");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
