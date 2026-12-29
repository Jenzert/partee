// A big night: 36 players in 12 teams. Updates that land in a burst are drawn together, the board still ends on the
// latest state, and the scorecard far down gets its «more to the side» fade once it comes into view.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/";
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let bad = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) bad++; };
(async () => {
  const N = 9, now = Date.now(), holes = Array.from({ length: N }, (_, i) => ({ name: ["Schouskjelleren", "Café Sara", "Bar Boca", "Tilt", "Bortenfor", "Pub Hjørnet", "Kaffebrenneriet", "Brewgata", "Olympen"][i], drink: "Pils 0,5", par: 2 + (i % 3), challenge: { type: "bar", text: "Skål med bartenderen." } }));
  const jpg = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + fs.readFileSync(`${__dirname}/${f}`).toString("base64"));
  const names = [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Tee-totalt", "🦀"], ["Gløggkameratene", "🐧"], ["Birdiebrødrene", "🦉"], ["Par for kursen", "🐯"], ["Slurkesnekkerne", "🦄"], ["Fore Play", "🐙"], ["Albatrossene", "🦢"], ["Kølleklubben", "🐻"], ["Siste runde", "🐳"]];
  const teams = {}, players = {};
  names.forEach(([name, emoji], k) => { const tid = "t" + k, at = 1 + (k % (N - 1)); teams[tid] = { name, emoji, hole: at, done: false, joinedAt: k, ready: true, photo: jpg[k % 2], holeAt: now - k * 60e3 };
    ["Anne", "Bjørn", "Cato"].forEach((n, j) => { const sc = {}; for (let i = 0; i < at; i++) sc[i] = 1 + ((i + j + k) % 4); players[`${tid}p${j}`] = { name: `${n} ${"ABCDEFGHIJKL"[k]}`, tid, scores: sc, joinedAt: k * 10 + j }; }); });
  const meta = { name: "Storkveld", createdAt: now - 4 * 3600e3, holes, mode: "teams", status: "live", startedAt: now - 3 * 3600e3, host: "x", awards: [{ title: "Beste lagnavn", bonus: 2 }, { title: "Beste lagbilde", bonus: 2 }] };
  await put("games/storkv", null); await put("games/storkv", { meta, teams, players, feed: {}, votes: {} });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { if (sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1"); localStorage.clear(); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"kvdev"'); localStorage.setItem("pubgolf.team.storkv", '"t9"'); localStorage.setItem("pubgolf.cer.storkv", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); bad++; });
  await p.goto(SITE + "#g-storkv"); await p.waitForSelector("#tabs:not([hidden])", { timeout: 20000 });
  await p.click('[data-tab="board"]'); await p.waitForTimeout(1500);
  const n0 = await p.evaluate(() => document.querySelectorAll(".stand[data-fk^='t:'], [data-fk^='t:']").length);
  ok(n0 >= 12, "tavla viser alle 12 lagene: " + n0);
  // A burst: eight updates within a moment.
  await p.evaluate(() => { window.__draws = 0; new MutationObserver(() => window.__draws++).observe(document.getElementById("app"), { childList: true }); });
  const ups = []; for (let k = 0; k < 8; k++) ups.push(put(`games/storkv/players/t${k}p0/scores/8`, 1));
  await Promise.all(ups); await put("games/storkv/teams/t11/name", "Siste runde nå");
  await p.waitForTimeout(1800);
  const st = await p.evaluate(() => ({ d: window.__draws, nm: document.getElementById("app").innerText.includes("Siste runde nå"), sc: [0, 1, 2, 3, 4, 5, 6, 7].every(k => data.G.byId["t" + k].players.some(x => x.scores[8] === 1)) }));
  ok(st.d >= 1 && st.d <= 4, "ni oppdateringer på rad gir få omtegninger: " + st.d);
  ok(st.nm && st.sc, "tavla ender på siste stand (nytt lagnavn og alle åtte slurkene)");
  // A tap is still drawn at once, not held back.
  const tap = await p.evaluate(() => { const before = window.__draws; view.plAll = data.G.gid; refresh(); return Promise.resolve().then(() => window.__draws > before); });
  ok(tap, "egne trykk tegnes med en gang");
  // The scorecard far down: its fade comes once it is near the screen.
  const sc0 = await p.evaluate(() => { const w = [...document.querySelectorAll(".table-wrap")].pop(); return w ? { fits: w.scrollWidth <= w.clientWidth + 2 } : null; });
  await p.evaluate(() => [...document.querySelectorAll(".table-wrap")].pop()?.scrollIntoView({ block: "center" })); await p.waitForTimeout(700);
  const sc1 = await p.evaluate(() => { const w = [...document.querySelectorAll(".table-wrap")].pop(); return w ? { more: w.classList.contains("more"), wide: w.scrollWidth > w.clientWidth + 2 } : null; });
  ok(sc0 && sc1 && sc1.more === sc1.wide, `scorekortet får kanten når det kommer fram (bredere: ${sc1?.wide}, kant: ${sc1?.more})`);
  await p.evaluate(() => { const w = [...document.querySelectorAll(".table-wrap")].pop(); w.scrollLeft = w.scrollWidth; }); await p.waitForTimeout(200);
  const sc2 = await p.evaluate(() => { const w = [...document.querySelectorAll(".table-wrap")].pop(); return { more: w.classList.contains("more"), less: w.classList.contains("less") }; });
  ok(!sc1.wide || (!sc2.more && sc2.less), "og kanten følger når man sveiper");
  // A player row far down still opens the player.
  await p.evaluate(() => document.querySelector("[data-pl]")?.scrollIntoView({ block: "center" })); await p.waitForTimeout(300);
  await p.click("[data-pl]"); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !!document.querySelector(".sheetwrap, .bsheet, [role=dialog]")), "en spiller åpnes fortsatt ved trykk");
  await b.close(); console.log(bad ? `${bad} feil` : "alt ok"); process.exit(bad ? 1 : 0);
})();
