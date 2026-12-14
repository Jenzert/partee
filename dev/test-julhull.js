// v588: in julemodus the hole sign (Hull N av M) gets a snow cap and a thin red ring; an ordinary round has neither. Reduced motion keeps the cap but drops the drop-in.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map((name, i) => ({ name, drink: "Øl", par: 2 }));
  for (const [gid, jul] of [["julh", true], ["vanh", false]]) {
    await put(`games/${gid}`, { meta: { name: jul ? "Julebordgolf" : "Fredagsgolf", host: "x", status: "live", startedAt: Date.now() - 1800e3, holes, jul, awards: [{ title: "Beste lagbilde", pts: 2 }] },
      teams: { t1: { name: "Nissebanden", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "Gløgg", emoji: "🦊", hole: 0, joinedAt: 2 } },
      players: { p1: { name: "Jens", tid: "t1", scores: { 0: 2 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", joinedAt: 2 } } });
  }
  const b = await chromium.launch();
  const look = async (gid, reduce) => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"d' + g + '"'); localStorage.setItem("pubgolf.mine", JSON.stringify([g])); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-" + gid); await wait(1600);
    if (SHOT) await p.screenshot({ path: `${SHOT}/julhull-${gid}${reduce ? "-rm" : ""}.png` });
    const r = await p.evaluate(() => { const h = document.querySelector(".teehead .holeno, .holeno"); if (!h) return null; const cs = getComputedStyle(h), bf = getComputedStyle(h, "::before"), hb = h.getBoundingClientRect();
      return { cap: bf.content !== "none" && bf.content !== "", bg: bf.backgroundColor, anim: bf.animationName, shadow: cs.boxShadow, h: parseFloat(bf.height), top: parseFloat(bf.top), hTop: hb.top, overflow: hb.right > innerWidth }; });
    await ctx.close(); return r;
  };
  const j = await look("julh"), v = await look("vanh"), rm = await look("julh", true);
  check(j, "hullskiltet vises i julerunden");
  check(j && j.cap && /255, 255, 255/.test(j.bg), "hullskiltet har snøhette i julemodus");
  check(j && /200, 49, 47/.test(j.shadow), "hullskiltet har en rød kant i julemodus: " + (j && j.shadow));
  check(j && j.anim === "snowcap", "snøhetten lander med en liten animasjon");
  check(j && j.top < 0 && j.h >= 10, "snøhetten stikker opp over skiltet");
  check(v && !v.cap, "vanlig runde har ingen snøhette");
  check(v && !/200, 49, 47/.test(v.shadow), "vanlig runde har ingen rød kant");
  check(rm && rm.cap && rm.anim === "none", "med redusert bevegelse ligger snøhetten stille");
  check(j && !j.overflow, "skiltet går ikke ut av skjermen");
  await b.close(); process.exit(fails ? 1 : 0);
})();
