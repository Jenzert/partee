// v598: in the prize-giving, a team on 2nd or 3rd place that won an award shows it under its name («📸 Beste lagbilde»), like the winner already does; a team without an award shows none. Reduced motion: the chip just stands there.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/medaw", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 4 * 3600e3, endedAt: Date.now() - 30e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }, { title: "Beste antrekk", bonus: 1, winner: "t3" }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, done: true, joinedAt: 1, photo: ph("#c33") }, t2: { name: "Gløgg", emoji: "🐸", hole: 2, done: true, joinedAt: 2, photo: ph("#3a3") }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 2, done: true, joinedAt: 3, photo: ph("#33c") }, t4: { name: "Humlene", emoji: "🐝", hole: 2, done: true, joinedAt: 4 } },
    votes: { t1: { 0: "t2" }, t2: { 0: "t3" }, t3: { 0: "t2" }, t4: { 0: "t2" } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([2, 3, 2]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3, 3, 2]), joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: sc([2, 2, 1]), joinedAt: 3 }, p4: { name: "Siri", tid: "t4", scores: sc([4, 3, 3]), joinedAt: 4 } } });
  const b = await chromium.launch();
  const run = async rm => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.medaw", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-medaw");
    const seen = {};
    for (let k = 0; k < 90 && !(seen[2] && seen[3]); k++) {
      await wait(200);
      const r = await p.evaluate(() => { const v = document.querySelector(".reveal.place"); if (!v) return null; const c = v.querySelector(".wawards span"); return { rank: v.dataset.rank, name: v.querySelector("h2")?.textContent, chips: [...v.querySelectorAll(".wawards span")].map(s => s.textContent.trim()), anim: c ? getComputedStyle(c).animationName : "" }; });
      if (r && !seen[r.rank]) { await wait(1300); seen[r.rank] = await p.evaluate(() => { const v = document.querySelector(".reveal.place"); const c = v?.querySelector(".wawards span"); return v && { rank: v.dataset.rank, name: v.querySelector("h2")?.textContent, chips: [...v.querySelectorAll(".wawards span")].map(s => s.textContent.trim()), anim: c ? getComputedStyle(c).animationName : "" }; }); if (SHOT && seen[r.rank]?.rank === "2") await p.screenshot({ path: `${SHOT}/medaljekaring-${rm}.png` }); }
    }
    await ctx.close(); return seen;
  };
  const a = await run("no-preference"), q = await run("reduce");
  check(a[2] && a[2].name === "Gløgg" && a[2].chips.join() === "📸 Beste lagbilde", "2. plass (Gløgg) viser kåringen de vant: " + (a[2] && a[2].chips.join()));
  check(a[2] && a[2].anim === "wawin", "kåringen spretter inn");
  check(a[3] && a[3].name === "Skumtoppene" && !a[3].chips.length, "3. plass uten kåring viser ingen");
  check(q[2] && q[2].chips.length === 1 && q[2].anim === "none", "med redusert bevegelse står kåringen stille");
  await b.close(); process.exit(fails ? 1 : 0);
})();
