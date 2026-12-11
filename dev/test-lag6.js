// The Lag tab with six teams in a live round, 360 px: one tidy line per team on top, the photo leader marked, and a team that moves on gets noticed.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = ["Tilt", "Boca", "Kniven", "Schouskjelleren", "Bar Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  const T = [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Par-tysvette", "🦄"], ["Tørste Tigre", "🐯"], ["Slurkeslottet", "🐙"]];
  const teams = {}, players = {}, photos = {};
  T.forEach(([name, emoji], k) => { const tid = "t" + (k + 1), hole = [3, 2, 2, 1, 4, 0][k]; teams[tid] = { name, emoji, joinedAt: k, ready: true, hole, holeAt: Date.now() - (k * 7 + 3) * 60e3 };
    for (let j = 0; j < 3; j++) { const sc = {}; for (let h = 0; h < hole; h++) sc[h] = 2 + ((k * 2 + j + h) % 3); players[`${tid}p${j}`] = { name: ["Jens", "Ola", "Kari", "Siri", "Per", "Mia"][(k + j) % 6] + k, tid, team: name, scores: sc, joinedAt: j }; }
    if (k % 2 === 0) photos[tid] = { img: J[k % 2] }; });
  await put("games/lagsex", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players, photos, votes: { t2: { 0: "t3" }, t4: { 0: "t3" } } });
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.lagsex", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-lagsex"); await wait(1500); await p.click('[data-tab="teams"]'); await wait(1200);
  const cards = await p.evaluate(() => [...document.querySelectorAll(".lteams .lteam")].map(c => { const m = c.querySelector(".mno"), lh = parseFloat(getComputedStyle(m).lineHeight) || 14;
    return { name: c.querySelector(".tnm")?.textContent.trim(), tag: m.textContent.replace(/\s+/g, " ").trim(), lines: Math.round(m.getBoundingClientRect().height / lh), wide: c.getBoundingClientRect().right > innerWidth + 1, pic: !!c.querySelector(".badge img, img") }; }));
  check(cards.length === 6, "alle seks lagene er med");
  check(cards.every(c => c.lines <= 1), "øverste linje på hvert kort holder seg på én linje: " + cards.filter(c => c.lines > 1).map(c => c.tag).join(" | "));
  check(cards.every(c => !c.wide), "ingen kort går utenfor skjermen");
  check(!cards.some(c => /📸 bilde/.test(c.tag)), "bildet står på kortet, så ingen ekstra «📸 bilde»-tekst");
  const lead = cards.find(c => /🏆 bilde/.test(c.tag));
  check(lead && lead.name === "Hole in Wine", "laget som leder bildekåringen er merket med 🏆");
  check(cards.filter(c => c.pic).length === 3, "lagene med bilde viser bildet");
  // A team moves on: its hole chip is bumped, the others stay still.
  await put("games/lagsex/teams/t4/hole", 2); await wait(700);
  const mv = await p.evaluate(() => [...document.querySelectorAll(".lteams .lteam")].map(c => !!c.querySelector(".tstat .chip.moved")));
  check(mv[3] && mv.filter(Boolean).length === 1, "laget som gikk videre får hullbrikken markert, ingen andre");
  check(/Hull 3/.test(await p.locator(".lteams .lteam").nth(3).innerText()), "og viser nytt hull");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
