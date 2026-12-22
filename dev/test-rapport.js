// v620 (App Store 1.2): another team's name and photo, and the photos in the album, can be reported or hidden. Hiding
// works at once on this phone; a report is written to games/<gid>/reports. The host can take a team out of the round.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const J = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Pils 0,5", par: 3 }));
  await put("games/rapp1", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 6e5, holes },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 1, ready: true }, t2: { name: "Stygt Navn", emoji: "🐸", hole: 1, joinedAt: 2, ready: true }, t3: { name: "Gløgg", emoji: "🐝", hole: 1, joinedAt: 3, ready: true } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1, scores: { 0: 2 } }, p2: { name: "Frekk Fyr", tid: "t2", joinedAt: 2, scores: { 0: 3 } }, p3: { name: "Ola", tid: "t3", joinedAt: 3, scores: { 0: 3 } } },
    photos: { t2: { img: J[0], at: Date.now() - 1e5 }, "t3~0": { img: J[1], at: Date.now() - 2e5, tid: "t3", hole: 0 } } });
  const b = await chromium.launch();
  const mk = async dev => { const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 780 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(d => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); localStorage.setItem("pubgolf.team.rapp1", '"t1"'); }, dev);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); await p.goto(SITE + "#g-rapp1"); await wait(2000); return p; };
  const p = await mk("me");
  await p.evaluate(() => teamSheet(data.G, "t2")); await wait(500);
  check(await p.locator("#tsreport").isVisible(), "lagarket til et annet lag har «Rapporter eller skjul laget»");
  if (SHOT) await p.screenshot({ path: SHOT + "/rapport-lag.png" });
  await p.click("#tsreport"); await wait(400);
  check(await p.locator("#rephide").isVisible() && await p.locator("#repsend").isVisible() && !(await p.locator("#repremove").count()), "valgene er «skjul» og «rapporter», og en vanlig spiller kan ikke fjerne laget");
  if (SHOT) await p.screenshot({ path: SHOT + "/rapport-valg.png" });
  await p.click("#repsend"); await wait(1500);
  const reps = Object.values(await get("games/rapp1/reports") || {});
  check(reps.length === 1 && reps[0].kind === "team" && reps[0].target === "t2", "rapporten er lagret i runden: " + JSON.stringify(reps.map(r => r.kind + ":" + r.target)));
  const vis = await p.evaluate(() => ({ name: data.G.byId.t2.name, photo: !!data.G.byId.t2.photo, players: data.G.byId.t2.players.map(x => x.name), body: document.body.innerText }));
  check(vis.name === "Skjult lag" && !vis.photo && !vis.players.includes("Frekk Fyr"), "laget er skjult med en gang: " + vis.name);
  check(!/Stygt Navn|Frekk Fyr/.test(vis.body), "navnet står ingen steder på skjermen");
  await p.reload(); await wait(2000);
  check(await p.evaluate(() => data.G.byId.t2.name) === "Skjult lag", "laget er fortsatt skjult etter omstart");
  // a photo in the album
  await p.evaluate(() => openPic(data.G, 0)); await wait(500);
  check(await p.locator("#picreport").isVisible(), "bildet i albumet har «Rapporter eller skjul bildet»");
  await p.click("#picreport"); await wait(400); await p.click("#rephide"); await wait(1200);
  check(await p.evaluate(() => data.G.album.length) === 0, "bildet er skjult på denne mobilen");
  check(Object.values(await get("games/rapp1/reports") || {}).length === 1, "å bare skjule sender ingen rapport");
  check(!!(await get("games/rapp1/photos/t3~0")), "bildet er ikke slettet for de andre");
  // the host can take a team out
  const h = await mk("hostdev");
  await h.evaluate(() => teamSheet(data.G, "t2")); await wait(400); await h.click("#tsreport"); await wait(400);
  check(await h.locator("#repremove").isVisible(), "verten kan fjerne laget fra runden");
  await h.click("#repremove"); await wait(200); await h.click("#repremove"); await wait(1500);
  check(!(await get("games/rapp1/teams/t2")) && !(await get("games/rapp1/players/p2")) && !(await get("games/rapp1/photos/t2")), "laget, spillerne og lagbildet er borte fra runden");
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  await b.close(); process.exit(fails ? 1 : 0);
})();
