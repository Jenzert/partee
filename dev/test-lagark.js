// «Lagene» underveis: trykk på et lagkort åpner laget, med hvor langt det har kommet og spillerne sortert best først (delt plass får samme tall). Trykk på en spiller åpner scorekortet. Lagbildet på kortet åpner fortsatt bildet. I lobbyen er kortene som før. Radene glir inn, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, status) => put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status, startedAt: Date.now() - 3600e3, host: "hostdev" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 2, photo: J } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 0 },
      b: { name: "Ola", tid: "t2", team: "Skumtoppene", scores: { 0: 4, 1: 4 }, joinedAt: 0 }, c: { name: "Per", tid: "t2", team: "Skumtoppene", scores: { 0: 2, 1: 3 }, joinedAt: 1 },
      d: { name: "Siri", tid: "t2", team: "Skumtoppene", scores: { 0: 3, 1: 2 }, joinedAt: 2 }, e: { name: "Nils", tid: "t2", team: "Skumtoppene", scores: {}, joinedAt: 3 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm) => { const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    if (await p.locator('[data-tab="teams"]').count()) { await p.click('[data-tab="teams"]'); await wait(900); } return [ctx, p]; };
  const sheet = p => p.evaluate(() => { const s = document.querySelector(".bsheet"); if (!s) return null; const rows = [...s.querySelectorAll(".tsp")];
    return { h: s.querySelector("h3")?.textContent, sub: s.querySelector(".shead p")?.textContent, track: s.querySelectorAll(".tsheettrack .clmtrack i").length, rows: rows.map(r => r.querySelector(".tspn").textContent + ":" + r.querySelector("strong").textContent + ":" + r.querySelector(".mk").textContent),
      aria: rows[0]?.getAttribute("aria-label"), anim: rows[0] ? getComputedStyle(rows[0]).animationName : "", pic: !!s.querySelector(".resultimg, .bigpic, img") && !rows.length }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("lark", "live");
    const [ctx, p] = await open("lark", rm);
    check(await p.locator('.lteam.tap[data-lt="t2"]').count() === 1, `${tg}: lagkortet kan trykkes`);
    { await p.locator('.lteam[data-lt="t2"]').scrollIntoViewIfNeeded(); await wait(200); const bb = await p.locator('.lteam[data-lt="t2"] .grow strong').boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); } await wait(rm === "reduce" ? 500 : 900);
    let r = await sheet(p);
    check(r && r.h === "Skumtoppene" && /^Hull 3 av 4 · /.test(r.sub), `${tg}: arket viser laget og hullet (${r && r.sub})`);
    check(r && r.track === 4, `${tg}: hullstreken står under (${r && r.track})`);
    check(r && r.rows.join(" ") === "1:Per:−1 1:Siri:−1 3:Ola:+2 –:Nils:–", `${tg}: spillerne best først, delt plass får samme tall (${r && r.rows.join(" ")})`);
    check(r && r.aria === "Per: −1 mot par, 2 av 4 hull. Åpne scorekortet", `${tg}: skjermleser hører stillingen (${r && r.aria})`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.anim === "tspin"), `${tg}: radene ${rm === "reduce" ? "står stille" : "glir inn"} (${r && r.anim})`);
    await p.click(".tsp >> nth=2"); await wait(700); r = await sheet(p);
    check(r && r.h === "Ola" && !r.rows.length, `${tg}: trykk på spiller åpner scorekortet (${r && r.h})`);
    await p.keyboard.press("Escape"); await wait(500); await p.evaluate(() => document.querySelector(".sheetbg")?.click()); await wait(500);
    // The photo badge still opens the photo.
    await p.locator('.lteam[data-lt="t2"] .badge[data-tpic]').click({ force: true }); await wait(900); r = await sheet(p);
    check(r && !r.rows.length && /Skumtoppene/.test(await p.locator(".bsheet").textContent()), `${tg}: lagbildet på kortet åpner bildet, ikke laglista`);
    await ctx.close();
  }
  // A keyboard user reaches the sheet through the hidden button.
  await seed("lark", "live"); { const [ctx, p] = await open("lark", "reduce"); await p.focus('.tnbtn[data-tsheet="t1"]'); await p.keyboard.press("Enter"); await wait(500); const r = await sheet(p); check(r && r.h === "Bogeybanden" && r.rows.length === 1, `tastatur: lagnavnet er en knapp som åpner laget (${r && r.h})`); await ctx.close(); }
  // In the lobby the cards are as before.
  await seed("lark2", "lobby"); { const [ctx, p] = await open("lark2", "reduce"); const n = await p.locator(".lteam.tap, [data-tsheet]").count(); check(n === 0, `lobby: kortene kan ikke trykkes (${n})`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
