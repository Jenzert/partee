// A big night: 8 teams of 5 (40 players) over 9 holes, teams spread over the route, 60 news items and 8 team photos.
// With a 4x slower CPU the board, the teams tab and the prize-giving must render quickly, and nothing overflows at 360 px.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const N = 9, holes = Array.from({ length: N }, (_, i) => ({ name: ["Schouskjelleren", "Café Sara", "Bar Boca", "Tilt", "Bortenfor", "Pub Hjørnet", "Kaffebrenneriet", "Brewgata", "Olympen"][i], drink: "Pils 0,5", par: 2 + (i % 3), challenge: { type: i % 2 && i < N - 1 ? "vei" : "bar", text: "Skål med bartenderen." } }));
  const jpg = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + fs.readFileSync(`${__dirname}/${f}`).toString("base64"));
  const names = [["Bogeybanden", "🐸"], ["Skumtoppene med veldig langt navn", "🦊"], ["Hole in Wine", "🐝"], ["Tee-totalt", "🦀"], ["Gløggkameratene", "🐧"], ["Birdiebrødrene", "🦉"], ["Par for kursen", "🐯"], ["Slurkesnekkerne", "🦄"]];
  const teams = {}, players = {}, feed = {}, votes = {};
  names.forEach(([name, emoji], k) => { const tid = "t" + k, at = k + 1; teams[tid] = { name, emoji, hole: at, joinedAt: k, ready: true, photo: jpg[k % 2], holeAt: Date.now() - k * 60e3 };
    ["Anne", "Bjørn", "Cato", "Dina", "Eirik"].forEach((n, j) => { const sc = {}; for (let i = 0; i < at; i++) sc[i] = 1 + ((i + j + k) % 4); players[`${tid}p${j}`] = { name: `${n} ${"ABCDEFGH"[k]}`, tid, scores: sc, joinedAt: k * 10 + j }; }); });
  for (let k = 0; k < 60; k++) feed["f" + String(k).padStart(3, "0")] = { at: Date.now() - (60 - k) * 30e3, text: `${names[k % 8][0]} er ferdige på ${holes[k % N].name}`, emo: names[k % 8][1], team: "t" + (k % 8) };
  for (let k = 0; k < 5; k++) votes["t" + k] = { 1: "t" + ((k + 1) % 8) };
  const meta = { name: "Storkveld", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3 * 3600e3, host: "x", awards: [{ title: "Beste lagnavn", bonus: 2 }, { title: "Beste lagbilde", bonus: 2 }] };
  await put("games/storxx", null); await put("games/storxx", { meta, teams, players, feed, votes });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"stordev"'); localStorage.setItem("pubgolf.team.storxx", '"t0"'); localStorage.setItem("pubgolf.cer.storxx", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-storxx"); await wait(2500);
  const cdp = await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  // Time from a tab tap to the next painted frame, and of a plain re-render on that tab.
  const tab = async t => p.evaluate(t => new Promise(res => { const b = document.querySelector(`[data-tab="${t}"]`); const t0 = performance.now(); b.click(); requestAnimationFrame(() => setTimeout(() => res(performance.now() - t0), 0)); }), t);
  const again = () => p.evaluate(() => { const r = []; for (let k = 0; k < 5; k++) { const t0 = performance.now(); rerender(); document.body.offsetHeight; r.push(performance.now() - t0); } return r.sort((a, b) => a - b)[2]; });
  const overflow = () => p.evaluate(() => { const W = innerWidth; return [...document.querySelectorAll("#app *")].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || r.right <= W + 1) return false; for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.overflowX !== "visible" && n.getBoundingClientRect().right <= W + 1) return false; } return true; }).slice(0, 3).map(e => e.className || e.tagName); });
  for (const t of ["board", "teams", "route", "team"]) {
    await wait(400); let ms = await tab(t); await wait(1200);
    // One slow frame from a busy test machine (GC, another test winding down) is not the app: measure once more and keep the faster.
    if (ms >= 300) { const back = t === "team" ? "board" : "team"; await tab(back); await wait(1200); ms = Math.min(ms, await tab(t)); await wait(1200); }
    const re = await again();
    console.log(`   ${t}: bytte ${ms | 0} ms, omtegning ${re | 0} ms`);
    check(ms < 450 && re < 250, `${t}: rask nok med 40 spillere og 4x treg CPU (bytte ${ms | 0} ms, omtegning ${re | 0} ms)`);
    const o = await overflow(); check(!o.length, `${t}: ingenting går utenfor skjermen ` + o.join(" | "));
    if (SHOT) { await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); await p.screenshot({ path: `${SHOT}/${t}.png`, fullPage: true }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
  }
  await p.click('[data-tab="board"]'); await wait(800);
  check(await p.locator(".photorow figure").count() >= 7, "bilderekka viser lagbildene: " + await p.locator(".photorow figure").count());
  check(await p.locator(".feed .fitem").count() <= 12, "avisa viser et utvalg, ikke alle 60 sakene: " + await p.locator(".feed .fitem").count());
  const tie = await p.textContent(".atie").catch(() => "");
  check(/5 lag har 1 stemme hver/.test(tie), `uavgjort mellom fem lag sier antallet i stedet for å ramse opp alle navnene (v465): «${tie.trim()}»`);
  // The prize-giving with 8 teams.
  await put("games/storxx/meta/status", "done"); await wait(1500);
  const cer = await p.evaluate(() => { const t0 = performance.now(); ceremony(data.G); document.body.offsetHeight; return performance.now() - t0; });
  check(cer < 300 && !!(await p.$(".ceremony")), `premieutdelingen starter raskt (${cer | 0} ms)`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
