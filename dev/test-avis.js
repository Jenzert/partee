// Klubbavisa after a long night (64 stories): real news on the front page, photo stories laid out right, «Les alle» quick.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const ph = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  const holes = ["Tilt", "Boca", "Kniven", "Schouskjelleren", "Bar Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  const teams = {}, players = {}; [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 3 }; players["p" + k] = { name: ["Jens", "Kari", "Mia"][k], tid: "t" + (k + 1), team: name, scores: { 0: 3, 1: 2 + k, 2: 3 }, joinedAt: 1 }; });
  const feed = {}; const T0 = Date.now() - 3 * 3600e3;
  const kinds = [["🐦", "Jens fikk birdie på Boca!"], ["🐸", "Bogeybanden er ferdige på Tilt"], ["🍻", "Skumtoppene: Skål til alle!"], ["📸", "Hole in Wine tok lagbilde!"], ["🔥", "Hole in Wine: Vi er on fire"], ["🦊", "Skumtoppene tømte glassene på Boca"], ["🎯", "Bogeybanden klarte utfordringen på Kniven"], ["🐢", "Bogeybanden: Venter på dere"]];
  for (let i = 0; i < 64; i++) { const [emo, text] = kinds[i % kinds.length]; feed["f" + String(i).padStart(3, "0")] = { at: T0 + i * 160e3, text: text + (i > 7 ? "" : ""), emo, dev: "x", ...(emo === "📸" ? { team: "t3" } : {}), ...(/^.*: /.test(text) ? { kind: "cheer" } : {}) }; }
  await put("games/feedxx", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: T0, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams, players, feed, photos: { t3: { img: ph } } });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.feedxx", '"t1"'); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-feedxx"); await wait(1500);
  await p.click('[data-tab="board"]'); await wait(1000);
  await p.evaluate(() => document.querySelector(".feed")?.scrollIntoView()); await wait(600);
  const lead = await p.locator(".feed .flead").innerText();
  check(/klarte utfordringen/.test(lead) && !/Venter på dere/.test(lead), "forsiden får en ekte nyhet, ikke et rop mellom lagene: «" + lead.replace(/\s+/g, " ").slice(0, 50) + "»");
  const row = await p.evaluate(() => { const it = document.querySelector(".feed .fitem.fpic"); if (!it) return null; const r = e => it.querySelector(e)?.getBoundingClientRect(); const a = r(".fago"), t = r(".fthumb"), g = r(".grow"); return { same: a && t && Math.abs((a.top + a.bottom) / 2 - (t.top + t.bottom) / 2) < 14, inside: a.right <= it.getBoundingClientRect().right + 1, gw: Math.round(g.width) }; });
  check(row && row.same && row.inside, "lagbildesaken har tiden på samme linje som bildet " + JSON.stringify(row));
  check(row && row.gw >= 120, "teksten i bildesaken har plass nok (" + (row && row.gw) + " px)");
  const before = await p.locator(".fitem").count();
  const t0 = Date.now(); await p.click("#feedmore"); await p.waitForFunction(() => document.querySelectorAll(".fitem").length >= 64, null, { timeout: 3000 }).catch(() => {}); const ms = Date.now() - t0;
  const after = await p.locator(".fitem").count();
  check(before <= 8 && after === 64 && ms < 1500, `«Les alle» viser alle 64 sakene (${before} → ${after}, ${ms} ms)`);
  const over = await p.evaluate(() => [...document.querySelectorAll(".feed *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
  check(!over, "ingenting i avisa går utenfor skjermen");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
