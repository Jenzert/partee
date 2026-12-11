// VoiceOver på tavla: plassering leses opp, spillerknappen sier mer enn navnet, ikke spilte hull heter «ikke spilt», birdie-merket er et bilde med tekst.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Lorry", 3]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {};
  [["t1", "Bogeybanden", "🐸", 2], ["t2", "Skumtoppene", "🦊", 3]].forEach(([tid, name, emoji, sc], k) => { teams[tid] = { name, emoji, joinedAt: k, ready: true, hole: 1 }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { 0: sc }, joinedAt: 1 }; });
  await put("games/srlesx", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "hostdev" }, teams, players });
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.srlesx", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-srlesx"); await wait(1200);
  await p.locator("#tabs button", { hasText: "Tavle" }).click(); await wait(800);
  const snap = await p.locator("main").first().ariaSnapshot();
  check(/1\. plass:[\s\S]*Bogeybanden/.test(snap) && /2\. plass:[\s\S]*Skumtoppene/.test(snap), "lagtavla leser opp plassering før lagnavnet");
  check(/button "Scorekortet til Spiller t1, 1\. plass, −1 mot par, 2 slurker etter 1 hull, 1 birdie"/.test(snap), "spillerknappen sier plass, score og birdies");
  check(/button "Scorekortet til Spiller t2, 2\. plass, på par, 3 slurker etter 1 hull"/.test(snap), "«E» leses som «på par»");
  check(/img "1 hull under par"/.test(snap), "birdie-merket er et bilde med tekst");
  check(/row "Spiller t1 2 ikke spilt ikke spilt 2"/.test(snap) && !/cell "·"/.test(snap), "ikke spilte hull heter «ikke spilt» i scorekortet");
  const vis = await p.evaluate(() => [...document.querySelectorAll(".stand .rk")].map(e => e.innerText.trim().split("\n")[0]));
  check(vis.slice(0, 2).join(",") === "1,2", "synlig plassnummer er uendret " + vis.join(","));
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
