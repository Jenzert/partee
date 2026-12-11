// The morning after: open the app from the home screen and the old link. Result, team photos, the «Beste lagbilde» winner, sharing, rematch.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg", "team1.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {}, photos = {};
  [["t1", "Bogeybanden", "🐸", [2, 2]], ["t2", "Skumtoppene", "🦊", [3, 2]], ["t3", "Hole in Wine", "🐝", [3, 3]]].forEach(([tid, name, emoji, sc], k) => { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 1, done: true }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { 0: sc[0], 1: sc[1] }, joinedAt: 1 }; photos[tid] = { img: J[k] }; });
  const y = Date.now() - 14 * 3600e3;
  await put("games/morgen", { meta: { name: "Fredagsgolf", createdAt: y - 4 * 3600e3, holes, mode: "teams", status: "done", startedAt: y - 3 * 3600e3, endedAt: y, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players, photos, votes: { t1: { 0: "t2" }, t2: { 0: "t3" }, t3: { 0: "t2" } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"devm1"'); localStorage.setItem("pubgolf.team.morgen", '"t1"'); localStorage.setItem("pubgolf.cer.morgen", "true"); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  // 1. The old link.
  await p.goto("http://localhost:8080/#g-morgen"); await wait(2000);
  const h = await p.locator(".winner h1").innerText().catch(() => "");
  check(/Skumtoppene vant/.test(h), "vinneren står øverst: «" + h.replace(/\s+/g, " ") + "»");
  const wp = p.locator("#wpic"), wb = await wp.boundingBox().catch(() => null);
  check(wb && wb.y + wb.height < 740 - 90, "«Beste lagbilde» med vinnerbildet er synlig uten å rulle");
  check(/Skumtoppene vant/.test(await wp.innerText().catch(() => "")) && await p.locator("#wpic img").count() === 1, "kortet viser vinnerlaget og bildet deres");
  const sb = await p.locator("#shareresult").boundingBox();
  check(sb && sb.y + sb.height < 740 - 80, "«Del resultatet» er synlig uten å rulle");
  await wp.click(); await wait(1200);
  const at = await p.evaluate(() => { const r = document.getElementById("awardsec").getBoundingClientRect(); return r.top; });
  check(at >= 0 && at < 300, "trykk på kortet går til kåringen med alle lagbildene");
  check(await p.locator(".photorow figure img").count() === 3, "alle tre lagbildene vises i kåringen");
  // 2. Sharing the picture works the morning after too.
  const png = await p.evaluate(async () => (await resultCanvas(data.G)).toDataURL("image/png").length);
  check(png > 20000, "resultatbildet lages");
  check(await p.locator("text=Revansj").count() > 0, "revansj er lett å finne");
  // 3. Home screen: the round is in the list with its winner.
  await p.goto("http://localhost:8080/#"); await wait(1600);
  const row = await p.locator(".gamerow").first().innerText().catch(() => "");
  check(/Fredagsgolf/.test(row) && /Ferdig/.test(row) && /Skumtoppene/.test(row), "på hjemskjermen står runden som ferdig med vinneren");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
