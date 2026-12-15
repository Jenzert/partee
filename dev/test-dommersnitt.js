// v589: on the referee screen the team average is no longer a bare «+0,8» on a line of its own. It says «snitt» and sits at the right end of the button row («Alle par»), on one line.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara", "Tilt"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/dsnitt", { meta: { name: "Fredagsgolf", host: "hostdev", status: "live", startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    players: { p1: { name: "Jens", scores: { 0: 2 }, joinedAt: 1 }, p2: { name: "Kari", scores: { 0: 4 }, joinedAt: 2 }, p3: { name: "Ola", scores: { 0: 2 }, joinedAt: 3 }, p4: { name: "Siri", scores: { 0: 3 }, joinedAt: 4 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); localStorage.setItem("pubgolf.mine", '["dsnitt"]'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-dsnitt"); await wait(1600);
  await p.evaluate(() => { view.tab = "ref"; rerender(); scrollTo(0, 0); }); await wait(900);
  if (SHOT) await p.screenshot({ path: `${SHOT}/dommersnitt.png` });
  const r = await p.evaluate(() => { const c = document.querySelector(".refteam .tscore"); if (!c) return null; const btn = document.querySelector("[data-rpar]"), cr = c.getBoundingClientRect(), br = btn?.getBoundingClientRect(), card = c.closest(".refteam").getBoundingClientRect();
    return { txt: c.innerText.replace(/\s+/g, " ").trim(), sr: c.textContent, inHead: !!c.closest(".teamhead"), sameRow: br && Math.abs((cr.top + cr.bottom) / 2 - (br.top + br.bottom) / 2) < 8, right: card.right - cr.right, lines: Math.round(cr.height / parseFloat(getComputedStyle(c).fontSize)) }; });
  check(r, "dommeren ser lagets snitt");
  check(r && /snitt/i.test(r.txt) && /\+0,8/.test(r.txt), "snittet sier «snitt» og ikke bare et tall: " + (r && r.txt));
  check(r && /snitt .*(mot|over) par/i.test(r.sr), "skjermlesere får snittet i ord");
  check(r && !r.inHead && r.sameRow, "snittet står på samme rad som «Alle par», ikke alene på en egen linje");
  check(r && r.right < 40, "snittet står helt til høyre på raden");
  await b.close(); process.exit(fails ? 1 : 0);
})();
