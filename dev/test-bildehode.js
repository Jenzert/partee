// v595: in the photo sheet the award icon sits right next to its title («📸 Beste lagbilde»), not stranded at the left edge with the title floating in the middle; the «1 av 2» counter stays on the right.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/bhode", { meta: { name: "Fredagsgolf", host: "x", mode: "teams", status: "live", startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 1, photo: ph("#c33") }, t2: { name: "Gløgg", emoji: "🐸", hole: 1, joinedAt: 2, photo: ph("#3a3") }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 1, joinedAt: 3, photo: ph("#33c") } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([2]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3]), joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: sc([2]), joinedAt: 3 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.bhode", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-bhode"); await wait(1800);
  await p.evaluate(() => { view.tab = "board"; rerender(); document.getElementById("awardsec")?.scrollIntoView(); }); await wait(900);
  await p.click('.photorow figure[data-t="t2"]'); await wait(1200);
  if (SHOT) await p.screenshot({ path: `${SHOT}/bildehode.png` });
  const r = await p.evaluate(() => { const l = document.querySelector(".picbig .label"); if (!l) return null; const emo = l.querySelector('[aria-hidden="true"]'), pos = l.querySelector(".pbpos"), lr = l.getBoundingClientRect(), er = emo.getBoundingClientRect(), pr = pos?.getBoundingClientRect();
    const rng = document.createRange(); const tn = [...(emo.parentElement.childNodes)].find(n => n.nodeType === 3 && /Beste/.test(n.textContent)); rng.selectNodeContents(tn); const tr = rng.getBoundingClientRect();
    return { gap: tr.left - er.right, right: pr ? lr.right - pr.right : 99, text: l.textContent.replace(/\s+/g, " ").trim() }; });
  check(r, "bildearket har en overskrift");
  check(r && r.gap >= 0 && r.gap < 14, `ikonet står inntil tittelen (avstand ${r && Math.round(r.gap)} px)`);
  check(r && r.right < 4, "telleren står fortsatt helt til høyre");
  check(r && /Beste lagbilde/.test(r.text) && /av 3/.test(r.text), "teksten er den samme: " + (r && r.text));
  await b.close(); process.exit(fails ? 1 : 0);
})();
