// v597: while the phone is offline, the red «Live» chip on Klubbavisa turns grey and says «Uten nett», so the board doesn't claim to be live; it goes back to «Live» when the net returns.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/avnett", { meta: { name: "Fredagsgolf", host: "x", mode: "teams", status: "live", startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([2]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3]), joinedAt: 2 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.avnett", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-avnett"); await wait(1800);
  await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(800);
  const chip = () => p.evaluate(() => { const c = [...document.querySelectorAll(".lbl-row .livechip")].find(x => /Klubbavisa/.test(x.parentElement.textContent)); if (!c) return null; c.scrollIntoView({ block: "center" }); const cs = getComputedStyle(c); return { txt: c.innerText.trim(), bg: cs.backgroundColor, anim: getComputedStyle(c, "::before").animationName }; });
  const on = await chip();
  check(on && /^Live$/i.test(on.txt), "på nett: avisa sier «Live»: " + (on && on.txt));
  await ctx.setOffline(true); await p.evaluate(() => dispatchEvent(new Event("offline"))); await wait(1500);
  const off = await chip(); if (SHOT) await p.screenshot({ path: `${SHOT}/avisnett-off.png` });
  check(off && /^Uten nett$/i.test(off.txt), "uten nett: avisa sier «Uten nett»: " + (off && off.txt));
  check(off && on && off.bg !== on.bg && off.anim === "none", "uten nett: chippen er grå og prikken blinker ikke");
  await ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event("online"))); await wait(3500);
  const back = await chip();
  check(back && /^Live$/i.test(back.txt) && back.bg === on.bg, "nettet tilbake: «Live» igjen: " + (back && back.txt));
  await b.close(); process.exit(fails ? 1 : 0);
})();
