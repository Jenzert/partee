// v593: after the round, when the host has already picked the award winners, the board no longer says «Stem nå! 0 av 3 har stemt» or «Venter på stemme fra …». The header says «Alle kåringene er avgjort», and a photo award nobody voted on says «Verten kåret …» instead of «Dere fikk ingen stemmer».
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  const seed = (gid, awards) => put("games/" + gid, { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 4 * 3600e3, endedAt: Date.now() - 600e3, holes, awards },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, done: true, joinedAt: 1, photo: ph("#c33") }, t2: { name: "Gløgg", emoji: "🐸", hole: 2, done: true, joinedAt: 2, photo: ph("#3a3") }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 2, done: true, joinedAt: 3 } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([2, 3, 2]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3, 3, 2]), joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: sc([2, 2, 1]), joinedAt: 3 } } });
  await seed("avgj", [{ title: "Beste lagbilde", bonus: 2, winner: "t2" }, { title: "Beste antrekk", bonus: 1, winner: "t1" }]);
  await seed("avopen", [{ title: "Beste lagbilde", bonus: 2 }, { title: "Beste antrekk", bonus: 1, winner: "t1" }]);
  const b = await chromium.launch();
  const look = async (gid, team) => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"d' + t + '"'); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); localStorage.setItem("pubgolf.cer." + g, "true"); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-" + gid); await wait(1800);
    await p.evaluate(() => { view.tab = "board"; rerender(); document.getElementById("awardsec")?.scrollIntoView(); }); await wait(900);
    if (SHOT) await p.screenshot({ path: `${SHOT}/avgjort-${gid}-${team}.png` });
    const r = await p.evaluate(() => ({ head: document.querySelector("#awardsec span")?.textContent || "", wait: !!document.querySelector(".vwait:not(.vdone)"), res: document.querySelector(".awres")?.textContent.trim() || "" }));
    await ctx.close(); return r;
  };
  const a = await look("avgj", "t1"), w = await look("avgj", "t2"), o = await look("avopen", "t1");
  check(a.head === "Alle kåringene er avgjort", "overskriften sier at kåringene er avgjort: " + a.head);
  check(!a.wait, "ingen «Venter på stemme fra» når verten har avgjort");
  check(/Verten kåret 🐸 Gløgg/.test(a.res) && !/ingen stemmer/.test(a.res), "lagbildet sier «Verten kåret Gløgg», ikke «Dere fikk ingen stemmer»: " + a.res);
  check(/Verten kåret dere!/.test(w.res), "vinnerlaget får «Verten kåret dere!»: " + w.res);
  check(/Stem nå! 0 av 3/.test(o.head) && o.wait, "er en kåring fortsatt åpen, står «Stem nå!» og hvem som mangler som før");
  await b.close(); process.exit(fails ? 1 : 0);
})();
