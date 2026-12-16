// v599 (v610: also ⚔️ for a won duel): the shared result picture marks award winners in the standings (👕 after Pilsfolket for «Beste antrekk», 📸 after Gløgg for «Beste lagbilde»), so the picture tells the whole night. Teams without awards get none.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/bkar", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 4 * 3600e3, endedAt: Date.now() - 30e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }, { title: "Beste antrekk", bonus: 1, winner: "t3" }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, done: true, joinedAt: 1, photo: ph("#c33") }, t2: { name: "Gløgg", emoji: "🐸", hole: 2, done: true, joinedAt: 2, photo: ph("#3a3") }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 2, done: true, joinedAt: 3, photo: ph("#33c") }, t4: { name: "Humlene", emoji: "🐝", hole: 2, done: true, joinedAt: 4, duel: { to: "t1", hole: 0, at: 1 } } },
    votes: { t1: { 0: "t2" }, t2: { 0: "t3" }, t3: { 0: "t2" }, t4: { 0: "t2" } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([2, 3, 3]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3, 3, 2]), joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: sc([2, 2, 1]), joinedAt: 3 }, p4: { name: "Siri", tid: "t4", scores: sc([4, 3, 3]), joinedAt: 4 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.bkar", '"t1"'); localStorage.setItem("pubgolf.cer.bkar", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-bkar"); await wait(2000);
  const r = await p.evaluate(async () => { const out = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, X, Y) { out.push({ t: String(t), X, Y }); return o.apply(this, arguments); }; const c = await resultCanvas(data.G); CanvasRenderingContext2D.prototype.fillText = o; return { out, url: c.toDataURL() }; });
  if (SHOT) require("fs").writeFileSync(SHOT + "/bildekaring.png", Buffer.from(r.url.split(",")[1], "base64"));
  const row = name => { const n = r.out.filter(o => o.t === name && o.X > 250).pop(); if (!n) return null; return r.out.filter(o => Math.abs(o.Y - n.Y) < 8 && o.X > n.X && /^\p{Extended_Pictographic}/u.test(o.t)).map(o => o.t); };
  check((row("Pilsfolket") || []).join() === "👕", "Pilsfolket har 👕 for «Beste antrekk» på lista: " + row("Pilsfolket"));
  check((row("Gløgg") || []).join() === "📸", "Gløgg har 📸 for «Beste lagbilde» på lista: " + row("Gløgg"));
  check(row("Skumtoppene") && row("Skumtoppene").join() === "⚔️", "v610: duellvinneren får ⚔️ på lista: " + row("Skumtoppene"));
  check(row("Humlene") && !row("Humlene").length, "lag uten kåring eller duellseier får ingen merker");
  await b.close(); process.exit(fails ? 1 : 0);
})();
