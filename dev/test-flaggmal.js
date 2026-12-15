// v590: on the route map, teams that are home wait at the flag (gold tokens under ⛳) instead of vanishing from the map. Teams still playing stay on their hole.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara", "Tilt"].map(name => ({ name, drink: "Øl", par: 2 }));
  await put("games/flagg", { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "live", startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🐸", hole: 1, joinedAt: 2 }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 3, done: true, joinedAt: 3 } },
    players: { p1: { name: "Jens", tid: "t1", scores: { 0: 2, 1: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 4 }, joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: { 0: 2, 1: 2, 2: 1, 3: 2 }, joinedAt: 3 } } });
  const b = await chromium.launch();
  const look = async reduce => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); localStorage.setItem("pubgolf.mine", '["flagg"]'); localStorage.setItem("pubgolf.team.flagg", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-flagg"); await wait(1500);
    await p.evaluate(() => { view.tab = "route"; rerender(); }); await wait(900);
    await p.evaluate(() => document.querySelector(".path .flagend")?.scrollIntoView({ block: "center" })); await wait(600);
    if (SHOT) await p.screenshot({ path: `${SHOT}/flaggmal${reduce ? "-rm" : ""}.png` });
    const r = await p.evaluate(() => { const f = document.querySelector(".path .flagend"); if (!f) return null; const flag = f.querySelector("span:not(.here)"), toks = [...f.querySelectorAll(".here.fin i")], fr = flag.getBoundingClientRect(), tr = toks[0]?.getBoundingClientRect(), hs = f.querySelector(".here.fin");
      const note = document.querySelector(".etanote")?.getBoundingClientRect();
      return { toks: toks.map(i => i.textContent), onHoles: [...document.querySelectorAll(".path .node .here i")].map(i => i.textContent), below: tr && tr.top > fr.top + fr.height * .5 && Math.abs((tr.left + tr.right) / 2 - (fr.left + fr.right) / 2) < 14, small: tr && tr.width < 32, plain: hs && getComputedStyle(hs).borderTopWidth === "0px" && getComputedStyle(hs).backgroundColor === "rgba(0, 0, 0, 0)", clear: !note || !tr || tr.bottom <= note.top + 2, anim: toks[0] && getComputedStyle(toks[0]).animationName }; });
    await ctx.close(); return r;
  };
  const r = await look(), rm = await look(true);
  check(r, "banekartet har et flagg");
  check(r && r.toks.join("") === "🦉", "laget i mål står ved flagget: " + (r && r.toks.join(",")));
  check(r && !r.onHoles.includes("🦉") && r.onHoles.includes("🦊") && r.onHoles.includes("🐸"), "lagene som spiller står fortsatt på hullet sitt");
  check(r && r.below && r.small, "merket sitter under flagget, midt på");
  check(r && r.plain, "merkene ligger ikke i en ekstra flaggsirkel");
  check(r && r.clear, "merket dekker ikke teksten under kartet");
  check(r && r.anim === "finpop", "merket spretter inn");
  check(rm && rm.toks.length === 1 && rm.anim === "none", "med redusert bevegelse står merket stille");
  await b.close(); process.exit(fails ? 1 : 0);
})();
