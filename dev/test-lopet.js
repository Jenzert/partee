// «Løpet» with many teams: the five furthest ahead and your own team, the rest behind «Vis alle». Eight or fewer: all, as before.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/";
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let bad = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) bad++; };
const N = 9, holes = Array.from({ length: N }, (_, i) => ({ name: "Bar " + (i + 1), drink: "Pils 0,5", par: 3, challenge: { type: "bar", text: "Skål." } }));
const seed = async (gid, n) => { const now = Date.now(), teams = {}, players = {};
  for (let k = 0; k < n; k++) { const tid = "t" + k, at = k === 1 ? N : (k * 5) % N; teams[tid] = { name: "Lag " + (k + 1), emoji: "🐸🦊🐝🦀🐧🦉🐯🦄🐙🦢🐻🐳"[k * 2] ? [..."🐸🦊🐝🦀🐧🦉🐯🦄🐙🦢🐻🐳"][k] : "🐸", hole: at, done: k === 1, joinedAt: k, ready: true, holeAt: now - k * 1000 };
    const sc = {}; for (let i = 0; i < at; i++) sc[i] = 3; players[tid + "p0"] = { name: "Spiller " + (k + 1), tid, scores: sc, joinedAt: k }; }
  await put("games/" + gid, null); await put("games/" + gid, { meta: { name: "Løpstest", createdAt: now - 3600e3, holes, mode: "teams", status: "live", startedAt: now - 3000e3, host: "x", awards: [] }, teams, players }); };
(async () => {
  await seed("lopbig", 12); await seed("lopsma", 8);
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"lopdev"'); localStorage.setItem("pubgolf.team.lopbig", '"t2"'); localStorage.setItem("pubgolf.team.lopsma", '"t2"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); bad++; });
  const race = () => p.evaluate(() => { const s = document.querySelector(".sheet.race"); return s && { lanes: [...s.querySelectorAll(".lane")].map(l => l.querySelector(".lname strong").textContent), me: !!s.querySelector(".lane.me"), h: s.offsetHeight, lbl: s.previousElementSibling.innerText.replace(/\n/g, " "), btn: document.getElementById("racemore")?.innerText || "" }; });
  await p.goto(SITE + "#g-lopbig"); await p.waitForSelector("#tabs:not([hidden])"); await p.click('[data-tab="board"]'); await p.waitForTimeout(900);
  let r = await race();
  ok(r && r.lanes.length === 6 && r.me, "12 lag: løpet viser seks baner, med eget lag: " + r?.lanes.join(", "));
  ok(r.lanes[0] === "Lag 2", "laget som er i mål står først");
  ok(/fremste og dere/.test(r.lbl), "overskriften sier hva som vises: " + r.lbl);
  ok(/Vis alle 12 lagene/.test(r.btn), "knappen sier hvor mange det er: " + r.btn);
  ok(r.h < 620, "løpet er kortere enn skjermen: " + r.h + " px");
  ok(/4 lag mellom/.test(await p.evaluate(() => document.querySelector(".racegap")?.innerText || "")), "det står hvor mange lag som er mellom");
  if (process.env.SHOT) { await p.evaluate(() => { document.getElementById("tabs").style.display = "none"; }); await p.locator(".sheet.race").screenshot({ path: process.env.SHOT }); await p.evaluate(() => { document.getElementById("tabs").style.display = ""; }); }
  await p.click("#racemore"); await p.waitForTimeout(500);
  r = await race();
  ok(r.lanes.length === 12 && /bare de fremste/.test(r.btn), "«Vis alle» åpner alle 12, og kan lukkes igjen");
  ok(await p.evaluate(() => document.activeElement?.id === "racemore"), "fokus blir på knappen");
  await put("games/lopbig/teams/t3/hole", 5); await p.waitForTimeout(900);
  ok((await race()).lanes.length === 12, "en ny stand lukker ikke lista");
  await p.click("#racemore"); await p.waitForTimeout(400);
  ok((await race()).lanes.length === 6, "og den lukkes ved nytt trykk");
  await p.goto(SITE + "#g-lopsma"); await p.waitForSelector("#tabs:not([hidden])"); await p.click('[data-tab="board"]'); await p.waitForTimeout(900);
  r = await race();
  ok(r.lanes.length === 8 && !r.btn && r.lanes[0] === "Lag 1", "8 lag: alle vises i vanlig rekkefølge, uten knapp");
  await b.close(); console.log(bad ? `${bad} feil` : "alt ok"); process.exit(bad ? 1 : 0);
})();
