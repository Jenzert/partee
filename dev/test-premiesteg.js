// v578: the prize-giving shows its steps at the bottom (spoon, awards, bronze, silver, winner), with the skip hint kept in view.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const T = [["t1", "Bogeybanden", "🐸", [3, 3, 3]], ["t2", "Skumtoppene", "🦊", [2, 2, 3]], ["t3", "Humlene", "🐝", [4, 3, 3]], ["t4", "Ølkameratene", "🍺", [2, 3, 3]], ["t5", "Pilsprinsene", "👑", [5, 5, 4]]];
  const teams = {}, players = {};
  T.forEach(([id, name, emoji, sc], k) => { teams[id] = { name, emoji, joinedAt: k, ready: true, hole: 3, done: true }; players[id + "p"] = { name: "Spiller " + k, tid: id, team: name, scores: { ...sc }, joinedAt: 1 }; });
  const mk = (gid, aw) => put("games/" + gid, { meta: { name: "Stegkveld", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, host: "x", awards: aw }, teams, players });
  await mk("psteg", [{ title: "Beste lagnavn", bonus: 1, winner: "t5" }]);
  const b = await chromium.launch();
  const run = async (gid, reduce) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, '"t3"'); }, gid);
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid);
    return { p, ctx, errs };
  };
  const bar = p => p.evaluate(() => { const s = document.querySelector(".ceremony .cersteps"); if (!s) return null; const r = s.getBoundingClientRect(); return { icons: [...s.querySelectorAll("li span")].map(x => x.textContent), on: [...s.querySelectorAll("li")].findIndex(l => l.classList.contains("on")), past: s.querySelectorAll("li.past").length, label: s.querySelector("li.on b")?.textContent || "", hint: s.querySelector("small").textContent.trim(), hidden: s.getAttribute("aria-hidden"), bottom: r.bottom, anim: getComputedStyle(s.querySelector("li.on span") || s).animationName }; });
  const { p, ctx, errs } = await run("psteg");
  await p.waitForTimeout(800);
  const b0 = await bar(p);
  check(b0 && b0.icons.join(" ") === "🥄 ⭐ 🥉 🥈 🏆", "stegraden viser treskje, kåringer, bronse, sølv og vinner" + (b0 ? ` (${b0.icons.join(" ")})` : " (mangler)"));
  check(b0 && b0.on === -1 && /5 steg til vinneren/.test(b0.hint), "trommevirvelen sier hvor mange steg som kommer");
  check(b0 && b0.hidden === "true" && b0.bottom <= 812, "raden er skjult for skjermleser og står nederst på skjermen");
  const seen = {};
  for (let k = 0; k < 40 && !seen.win; k++) {
    await p.waitForTimeout(350);
    const s = await bar(p), t = await p.evaluate(() => document.querySelector(".ceremony")?.innerText || "");
    if (s && s.on >= 0 && !seen[s.on]) seen[s.on] = { ...s, t };
    if (/Se hele tavla/.test(t)) seen.win = { s, t };
  }
  check(seen[0] && /TRESKJEEN/i.test(seen[0].t) && seen[0].label === "Treskjeen" && seen[0].past === 0, "treskjeen lyser som første steg");
  check(seen[1] && /KÅRINGENE/.test(seen[1].t) && seen[1].past === 1, "kåringene er steg to, treskjeen er ferdig");
  check(seen[2] && /3\. PLASS/.test(seen[2].t) && seen[2].label === "3. plass" && /Trykk for å hoppe til vinneren/.test(seen[2].hint), "bronsen er steg tre, og hoppetipset står fortsatt");
  check(seen[4] && seen[4].past === 4 && /Og vinneren er/.test(seen[4].t) && !/Trykk/.test(seen[4].hint), "«Og vinneren er …» tenner pokalen uten hoppetips");
  check(seen.win && seen.win.s === null, "vinnerskjermen har ikke stegraden");
  check(seen[2] && seen[2].anim === "cstpop", "steget som tennes spretter inn");
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await ctx.close();
  // Tapping early skips straight to the winner, with no step row left behind.
  await mk("psteg2", [{ title: "Beste lagnavn", bonus: 1, winner: "t5" }]);
  const r2 = await run("psteg2", true);
  await r2.p.waitForTimeout(2600);
  const rm = await bar(r2.p);
  check(rm && rm.on === 0 && rm.anim === "none", "redusert bevegelse: steget skifter uten sprett");
  await r2.p.mouse.click(187, 300); await r2.p.waitForTimeout(500);
  check(!(await bar(r2.p)) && /Se hele tavla/.test(await r2.p.evaluate(() => document.querySelector(".ceremony")?.innerText || "")), "trykk hopper til vinneren og stegraden forsvinner");
  // A shared win with no awards goes straight to the winner: no row.
  await put("games/psteg3", { meta: { name: "To lag", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, host: "x" }, teams: { t1: teams.t1, t2: teams.t2 }, players: { t1p: { ...players.t1p, scores: { ...players.t2p.scores } }, t2p: players.t2p } });
  const r3 = await run("psteg3");
  await r3.p.waitForTimeout(800);
  check(!(await bar(r3.p)), "delt seier uten kåringer: ingen stegrad, bare trommevirvel og vinner");
  await b.close();
})();
