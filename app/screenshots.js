// Lager App Store-skjermbilder (1320×2868, iPhone 6.9") med en kort overskrift over hvert bilde.
// Krever at dev-serverne kjører: bash dev/up.sh
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs"), path = require("path");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
const OUT = path.join(__dirname, "screenshots"); fs.mkdirSync(OUT, { recursive: true });
const pic = f => "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "..", "dev", f)).toString("base64");
const P = [pic("team1.jpg"), pic("team2.jpg"), pic("team1.jpg"), pic("team2.jpg")];
const bars = [["Tilt", 59.9139, 10.7522], ["Boca", 59.9156, 10.7580], ["Kniven", 59.9172, 10.7611], ["Lorry", 59.9195, 10.7398], ["Bohemen", 59.9131, 10.7489], ["Crowbar", 59.9149, 10.7643]];
const holes = bars.map(([name, lat, lon], i) => ({ name, lat, lon, drink: ["Pils", "Cider", "Shot", "Pils", "Vin", "Pils"][i], par: [3, 2, 1, 3, 2, 3][i] }));
const T = [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Par-ty People", "🦄"]];
function game(status, hole, extra = {}) {
  const teams = {}, players = {};
  T.forEach(([name, emoji], k) => {
    teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: status === "done" ? holes.length : hole - (k % 2), done: status === "done", photo: P[k] };
    ["Jens", "Kari", "Mia", "Ola", "Siri", "Per", "Ida", "Emil"].slice(k * 2, k * 2 + 2).forEach((n, j) => {
      const sc = {}; for (let h = 0; h < (status === "done" ? holes.length : hole - (k % 2)); h++) sc[h] = Math.max(1, holes[h].par + ((k + h + j) % 3) - 1 - (k === 1 ? 1 : 0));
      players[`p${k}${j}`] = { name: n, tid: "t" + (k + 1), team: name, scores: sc, joinedAt: j };
    });
  });
  return { meta: { name: "Fredagsrunden", area: "Grünerløkka", createdAt: Date.now(), holes, mode: "teams", status, startedAt: Date.now() - 5400e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: status === "done" ? "t2" : "" }, { title: "Beste antrekk", bonus: 1, winner: status === "done" ? "t3" : "" }], ...extra }, teams, players, votes: { t1: { 0: "t2" }, t3: { 0: "t2" } } };
}
const shots = [
  { cap: "Pubgolf med gjengen.\nTavla er live hos alle.", gid: "shtav", data: () => game("live", 4), go: async p => { await p.click('[data-tab="board"]'); await wait(1500); } },
  { cap: "Hvert lag fører\npå sin egen mobil.", gid: "shlag", data: () => game("live", 3), go: async p => {} },
  { cap: "Lagbildet kan\ngi −2 slag.", gid: "shpic", data: () => game("live", 4), go: async p => { await p.click('[data-tab="board"]'); await wait(1200); await p.evaluate(() => { const a = document.querySelector("#awardsec"); if (a) window.scrollTo(0, a.getBoundingClientRect().top + scrollY - 90); }); await wait(1200); } },
  { cap: "Premieutdeling når\nsiste lag er i mål.", gid: "shcer", data: () => game("done", 6), go: async p => { await p.evaluate(() => ceremony(data.G)); for (let k = 0; k < 14 && !(await p.$("#cerclose")); k++) { await p.locator(".ceremony").click({ position: { x: 195, y: 500 }, force: true }).catch(() => {}); await wait(800); } await wait(2200); } },
  { cap: "Del koden.\nSå er alle med.", gid: "shlob", data: () => { const g = game("lobby", 0); for (const t of Object.values(g.teams)) t.hole = 0; g.teams.t4.ready = false; for (const p of Object.values(g.players)) p.scores = {}; return g; }, go: async p => {} },
  { cap: "Utfordre et lag\ntil duell.", gid: "shduel", data: () => { const g = game("live", 3); g.teams.t1.duel = { to: "t2", hole: 3, at: Date.now() }; return g; }, go: async p => { await p.evaluate(() => { const d = document.querySelector(".duelcard"); if (d) window.scrollTo(0, d.getBoundingClientRect().top + scrollY - 330); }); await wait(800); } },
  { cap: "Kvelden spilles av\nkort for kort.", gid: "shstory", data: () => { const g = game("done", 6); g.teams.t1.duel = { to: "t2", hole: 2, at: 1 }; return g; }, go: async p => { await p.click('[data-tab="board"]').catch(() => {}); await wait(1000); await p.click("#storyopen"); await wait(800); for (let k = 0; k < 12 && !(await p.$(".st-win.on")); k++) { await p.keyboard.press("ArrowRight"); await wait(250); } await wait(1800); } },
];
(async () => {
  const b = await chromium.launch();
  for (const [i, s] of shots.entries()) {
    await put("games/" + s.gid, s.data());
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); localStorage.setItem("pubgolf.cer." + g, "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); }, s.gid);
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-" + s.gid); await wait(2500);
    await s.go(p); await wait(600);
    const raw = path.join(OUT, `raw-${i + 1}.png`); await p.screenshot({ path: raw }); await ctx.close();
    const f = await (await b.newContext({ viewport: { width: 1320, height: 2868 } })).newPage();
    await f.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@144,800&display=block" rel="stylesheet"></head><body style="margin:0;width:1320px;height:2868px;background:#1f6b45;display:flex;flex-direction:column;align-items:center;overflow:hidden;font-family:Fraunces,Georgia,serif">
      <h1 style="margin:150px 60px 90px;color:#fbf3dc;font-size:118px;line-height:1.05;text-align:center;font-weight:800;white-space:pre-line">${s.cap}</h1>
      <img src="data:image/png;base64,${fs.readFileSync(raw).toString("base64")}" style="width:1060px;border-radius:72px;border:10px solid #e0ae35;box-shadow:0 40px 80px rgba(0,0,0,.35)"></body></html>`);
    await f.waitForLoadState("networkidle").catch(() => {}); await wait(500);
    await f.screenshot({ path: path.join(OUT, `${i + 1}.png`) }); fs.rmSync(raw);
  }
  await b.close(); console.log("skjermbildene ligger i app/screenshots");
})();
