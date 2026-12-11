// «Beste lagbilde» in the prize-giving: the photo develops first, the team name comes after it, then the stamp. With reduced motion it is all there at once.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg", "team1.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {}, photos = {};
  [["t1", "Bogeybanden", "🐸", [2, 2]], ["t2", "Skumtoppene", "🦊", [3, 2]], ["t3", "Hole in Wine", "🐝", [3, 3]]].forEach(([tid, name, emoji, sc], k) => { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 1, done: true }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { 0: sc[0], 1: sc[1] }, joinedAt: 1 }; photos[tid] = { img: J[k] }; });
  await put("games/avslx", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, endedAt: Date.now(), host: "hostdev", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "t3" }, { title: "Beste lagbilde", bonus: 2, winner: "t2" }] }, teams, players, photos });
  const b = await chromium.launch(), errs = [];
  const open = async rm => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.avslx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-avslx");
    await p.waitForSelector(".awstep", { timeout: 15000 }); return p;
  };
  const st = p => p.evaluate(() => { const q = s => document.querySelector(s), cs = e => e ? getComputedStyle(e) : null;
    const img = cs(q(".awrow.pic .awpol img")), cap = cs(q(".awrow.pic figcaption")), stamp = cs(q(".awrow.pic .awstamp"));
    const dark = img && img.filter !== "none" && /brightness\(0\.[0-4]/.test(img.filter);
    return { dark, filter: img?.filter || "", cap: cap ? +cap.opacity : -1, stamp: stamp ? +stamp.opacity : -1 }; });
  // 1. Normal motion: sample the reveal.
  const p = await open("no-preference"), seen = [];
  const t0 = Date.now(); while (Date.now() - t0 < 3600) { seen.push({ t: Date.now() - t0, ...(await st(p)) }); await wait(60); }
  const darkFrames = seen.filter(s => s.dark);
  check(darkFrames.length > 0, "bildet starter mørkt og fremkalles");
  check(darkFrames.every(s => s.cap < 0.05), "lagnavnet kommer ikke før bildet er fremkalt");
  const capAt = seen.find(s => s.cap > 0.9)?.t, stampAt = seen.find(s => s.stamp > 0.9)?.t;
  check(capAt && stampAt && capAt < stampAt, `lagnavnet kommer før stempelet (${capAt} ms / ${stampAt} ms)`);
  const end = seen[seen.length - 1];
  check(end.filter === "none" && end.cap > .99 && end.stamp > .99, "til slutt er bildet skarpt og alt er synlig " + JSON.stringify(end));
  // The photo stays up long enough to be looked at before the podium takes over.
  let stay = 0; const t1 = Date.now(); while (await p.$(".awstep") && Date.now() - t1 < 8000) await wait(100); stay = Date.now() - t0;
  check(stay > 4200, `kåringene står i minst 4 sekunder (${stay} ms)`);
  // 2. Reduced motion: no developing, no waiting for the name.
  const r = await open("reduce"); await wait(150); const s = await st(r);
  check(s.filter === "none" && s.cap === 1, "med redusert bevegelse vises bilde og navn med en gang");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
