// Laget som ligger sist får et mål i stedet for en dom: «3 hull igjen · 6 slag til 🐝 Hole in Wine» i plasseringslinja.
// Bare sistelaget, bare mens runden går, og teksten får plass uten å kuttes på 360 (på 320 faller hulltallet bort).
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const holes = ["Tilt", "Boca", "Kniven", "Lorry", "Bohemen"].map(name => ({ name, drink: "Pils", par: 3 }));
const seed = () => { const teams = {}, players = {}; [["Bogeybanden", "🐸", [6, 5]], ["Skumtoppene", "🦊", [2, 3]], ["Hole in Wine", "🐝", [3, 2]]].forEach(([name, emoji, sc], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 2 }; players["p" + k] = { name: "A" + k, tid: "t" + (k + 1), team: name, scores: { ...sc }, joinedAt: 1 }; players["q" + k] = { name: "B" + k, tid: "t" + (k + 1), team: name, scores: { ...sc }, joinedAt: 2 }; });
  return put("games/sistx", { meta: { name: "Fredagsrunden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players }); };
(async () => {
  const b = await chromium.launch();
  const look = async (W, tid) => {
    const ctx = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(t => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.sistx", JSON.stringify(t)); }, tid);
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-sistx"); await wait(2000);
    const r = await p.evaluate(() => { const h = document.querySelector(".rival .rhunt"), w = document.querySelector(".rival .rwhere"); return { hunt: h?.innerText || "", where: w?.innerText || "", cut: h ? h.scrollWidth > h.clientWidth + 1 : false, over: document.documentElement.scrollWidth > innerWidth }; });
    await ctx.close(); return r;
  };
  await seed();
  for (const W of [360, 320]) {
    const r = await look(W, "t1");
    ok(/6 slag til 🐝 Hole in Wine/.test(r.hunt), `${W}px: sistelaget ser hvor mye som skal til («${r.hunt}»)`);
    ok(W === 360 ? /^3 hull igjen · / .test(r.hunt) : !/hull igjen/.test(r.hunt), `${W}px: ${W === 360 ? "hullene som er igjen står først" : "hulltallet faller bort så navnet får plass"}`);
    ok(!r.cut && !r.over, `${W}px: målet kuttes ikke og siden renner ikke over`);
  }
  const lead = await look(360, "t2"); ok(!lead.hunt && /lag (foran|bak dere|på samme bar)|samme bar/.test(lead.where), "lederen ser vanlig rutelinje, ikke noe mål");
  await put("games/sistx/teams/t1/done", true); await put("games/sistx/teams/t1/hole", 5);
  const done = await look(360, "t1"); ok(!done.hunt, "et lag i mål får ikke jakttekst");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
