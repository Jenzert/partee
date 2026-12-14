// v587: under «X leder!» once teams start finishing, the board says how many teams are home and who is last out, with a dot per team.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, spec) => { const teams = {}, players = {};
    spec.forEach(([name, emoji, h], k) => { const id = "t" + k; teams[id] = { name, emoji, joinedAt: k, ready: true, hole: Math.min(h, 3), done: h === 4 }; const s = {}; for (let i = 0; i < h; i++) s[i] = k === 0 ? 2 : 3; players["p" + k] = { name: "S" + k, tid: id, scores: s, joinedAt: 1 }; });
    return fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Mål", createdAt: Date.now(), startedAt: Date.now() - 7200e3, holes, mode: "teams", status: "live", host: "x", awards: [] }, teams, players }) }); };
  const b = await chromium.launch(), errs = [];
  const look = async (gid, me, rm = "no-preference", vw = 375) => {
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, m]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(m)); }, [gid, me]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(900);
    const r = await p.evaluate(() => { const g = document.querySelector(".hero .goalline"); if (!g) return null; const r = g.getBoundingClientRect();
      return { txt: g.querySelector("span:last-child").textContent.trim(), dots: [...g.querySelectorAll(".gldots i")].map(i => i.textContent || "·").join(""), hidden: g.querySelector(".gldots").getAttribute("aria-hidden"), anim: getComputedStyle(g.querySelector(".gldots i.in")).animationName, inside: r.left >= 0 && r.right <= innerWidth + .5 && document.documentElement.scrollWidth <= innerWidth }; });
    await ctx.close(); return r;
  };
  const S = [["Bogeybanden", "🐸", 4], ["Skumtoppene", "🦊", 4], ["Humlene", "🐝", 3], ["Pilsprinsene", "👑", 1], ["Ølkameratene", "🍺", 2]];
  await seed("imal1", S);
  let r = await look("imal1", "t2");
  check(r && r.txt === "2 av 5 lag er i mål. Sist ute er 👑 Pilsprinsene, på hull 2.", `to i mål: «${r?.txt}»`);
  check(r && r.dots === "🐸🦊···" && r.hidden === "true" && r.anim === "glin", `én prikk per lag, de i mål med emoji først (${r?.dots})`);
  r = await look("imal1", "t3", "reduce", 320);
  check(r && r.txt === "2 av 5 lag er i mål. Dere er sist ute, på hull 2." && r.anim === "none" && r.inside, `sist ute selv, 320 px og rolig: «${r?.txt}»`);
  await seed("imal2", [["Bogeybanden", "🐸", 4], ["Skumtoppene", "🦊", 4], ["Humlene", "🐝", 3]]);
  r = await look("imal2", "t0");
  check(r && r.txt === "2 av 3 lag er i mål. Bare 🐝 Humlene igjen, på hull 4.", `ett lag igjen: «${r?.txt}»`);
  r = await look("imal2", "t2");
  check(r && r.txt === "2 av 3 lag er i mål. Bare dere igjen, på hull 4.", `ett lag igjen, og det er dere: «${r?.txt}»`);
  await seed("imal3", [["Bogeybanden", "🐸", 3], ["Skumtoppene", "🦊", 2]]);
  r = await look("imal3", "t0");
  check(r === null, "ingen i mål ennå: ingen linje");
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
