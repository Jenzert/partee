// v616: håndlaget, runde 4. The rules are numbered in pencil instead of a row of emoji, and the challenge card on the
// hole has a drawn target instead of 🎯.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const EMO = /\p{Extended_Pictographic}/u;
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Pils 0,5", par: 3, challenge: { type: "bar", text: "Skål med bartenderen" } }));
  await put("games/hand5", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 6e5, holes },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true } }, players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.hand5", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE); await wait(1500);
  const r = await p.evaluate(() => [...document.querySelectorAll(".rules.emo li")].map(l => getComputedStyle(l, "::before").content));
  check(r.length >= 6 && r.every(c => !EMO.test(c)), "reglene er nummerert, ikke merket med emoji: " + r.slice(0, 3).join(" "));
  await p.goto(SITE + "#g-hand5"); await p.reload(); await wait(2000);
  const c = await p.evaluate(() => { const e = document.querySelector(".challenge"); if (!e) return null; const s = getComputedStyle(e, "::before"); return { content: s.content, mask: s.maskImage || s.webkitMaskImage }; });
  check(c && !EMO.test(c.content) && /url\(/.test(c.mask || ""), "utfordringskortet har en tegnet blink: " + JSON.stringify(c && c.content));
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  await b.close(); process.exit(fails ? 1 : 0);
})();
