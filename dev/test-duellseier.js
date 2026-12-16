// v609: when a duel settles, the winners' phone celebrates once (confetti and a toast); a reload does not repeat it.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/dsei", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 600e3, holes, awards: [] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true, duel: { to: "t2", hole: 0, at: Date.now() } }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, ready: true } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p3: { name: "Ola", tid: "t2", scores: { 0: 3 }, joinedAt: 3 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.dsei", '"t1"');
    window.__toasts = []; window.__conf = 0; addEventListener("DOMContentLoaded", () => { const t = window.toast, c = window.confetti; });
  });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-dsei"); await wait(1800);
  await p.evaluate(() => { const ot = toast, oc = confetti; window.toast = (t, e, k) => { __toasts.push(t); return ot(t, e, k); }; window.confetti = n => { __conf++; return oc(n); }; });
  await put("games/dsei/players/p1/scores", { 0: 2 }); await wait(2200);
  const t = await p.evaluate(() => __toasts);
  check(t.some(x => /Dere vant duellen mot Gløgg/.test(x)), "vinnerne får beskjed: " + t.join(" | "));
  check(await p.evaluate(() => __conf) >= 1, "og konfetti");
  await p.reload(); await wait(1800);
  await p.evaluate(() => { window.__toasts = []; const ot = toast; window.toast = (t, e, k) => { __toasts.push(t); return ot(t, e, k); }; });
  await put("games/dsei/feed/x1", { at: Date.now(), text: "hei", emo: "👋" }); await wait(2000);
  check(!(await p.evaluate(() => __toasts)).some(x => /duellen/.test(x)), "etter omlasting feires det ikke igjen");
  await b.close(); process.exit(fails ? 1 : 0);
})();
