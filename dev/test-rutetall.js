// Rute-fanen: midt i runden viser de tre tallene kvelden så langt (hull spilt, gått, tid ute), ikke planen på nytt.
// Når laget er i mål, kommer planen tilbake (barer, gåtur, minutter) med kartknappen.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const bars = [["Tilt", 59.9139, 10.7522], ["Boca", 59.9156, 10.758], ["Kniven", 59.9172, 10.7611], ["Lorry", 59.9195, 10.7398]];
  const holes = bars.map(([name, lat, lon]) => ({ name, lat, lon, drink: "Pils", par: 3 }));
  await put("games/rtall", { meta: { name: "Runden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 95 * 60000, host: "hostdev" }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 2 }, t2: { name: "Skum", emoji: "🦊", joinedAt: 2, ready: true, hole: 1 } }, players: { p0: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3 }, joinedAt: 0 }, p1: { name: "Kari", tid: "t2", team: "Skum", scores: { 0: 3 }, joinedAt: 0 } } });
  const b = await chromium.launch(), W = +(process.env.VW || 375);
  const ctx = await b.newContext({ viewport: { width: W, height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.team.rtall", '"t1"'); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer.rtall", "true"); });
  const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-rtall"); await wait(1800); await p.click("[data-tab=route]"); await wait(1200);
  const st = () => p.evaluate(() => { const r = document.querySelector(".statrow"); return r && { live: r.classList.contains("live"), t: r.innerText.replace(/\s+/g, " "), over: [...r.querySelectorAll(".stat")].some(s => s.scrollWidth > s.clientWidth + 1) }; });
  let s = await st();
  ok(s && s.live && /2\s*\/4 hull spilt/i.test(s.t), `midt i runden: hull spilt («${s?.t}»)`);
  ok(s && /gått/i.test(s.t) && !/– gått/i.test(s.t), "viser hvor langt laget har gått");
  ok(s && /1 t 35 ute/i.test(s.t), "viser hvor lenge dere har vært ute");
  ok(s && !s.over, "tallene får plass");
  await put("games/rtall/teams/t1/done", true); await put("games/rtall/teams/t1/hole", 4); await wait(1500);
  s = await st();
  ok(s && !s.live && /4 barer/i.test(s.t) && /gåtur/i.test(s.t), `i mål: planen er tilbake («${s?.t}»)`);
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
