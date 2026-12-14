// v569: Lagene teller lagbildene midt i runden: «3 av 4 lag har lagbilde. «Beste lagbilde» gir −2 slag.», med ett lite bilde per lag i samme rekkefølge som lista. Lag uten bilde får «Mangler lagbilde» (eget lag: «Dere mangler lagbilde»). Borte når alle har bilde eller kåringen er avgjort.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, nopic, extra = {}) => { const teams = {}, players = {};
    [["t1", "Bogeybanden", "🐸", 3], ["t2", "Skumtoppene", "🦊", 3], ["t3", "Humlene", "🐝", 4], ["t4", "Ølkameratene", "🍺", 2]].forEach(([id, name, emoji, sc], k) => {
      teams[id] = { name, emoji, joinedAt: k, ready: true, hole: 1, ...(nopic.includes(id) ? {} : { photo: J }) };
      players[id + "p"] = { name: id + "p", tid: id, team: name, scores: { 0: sc }, joinedAt: 0 }; });
    return put("games/" + gid, { meta: { name: "Julebordgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "x", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "", ...extra }] }, teams, players }); };
  const b = await chromium.launch(), errs = [];
  const look = async (gid, rm) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.evaluate(() => { view.tab = "teams"; rerender(); }); await wait(1300);
    const r = await p.evaluate(() => { const pc = document.querySelector(".piccount");
      return { txt: pc ? pc.textContent.replace(/\s+/g, " ").trim() : "", dots: pc ? [...pc.querySelectorAll(".pcdots i")].map(i => i.classList.contains("on") ? 1 : 0).join("") : "",
        order: [...document.querySelectorAll(".lteams .lteam")].map(l => l.querySelector(".nopictag") ? 0 : 1).join(""),
        tags: [...document.querySelectorAll(".lteams .lteam")].map(l => l.querySelector(".nopictag")?.textContent.trim() || ""),
        anim: pc?.querySelector(".pcdots i.on") ? getComputedStyle(pc.querySelector(".pcdots i.on")).animationName : "", inside: !pc || pc.getBoundingClientRect().right <= innerWidth }; });
    await ctx.close(); return r; };
  await seed("lbaa", ["t3"]);
  let r = await look("lbaa", "no-preference");
  check(r.txt === "3 av 4 lag har lagbilde. «Beste lagbilde» gir −2 slag.", `telling: «${r.txt}»`);
  check(r.dots.length === 4 && r.dots === r.order, `ett bilde per lag i lista sin rekkefølge (${r.dots} / ${r.order})`);
  check(r.tags.filter(Boolean).join() === "📷 Mangler lagbilde", `Humlene merket: ${r.tags.filter(Boolean)}`);
  check(r.anim === "pcpop" && r.inside, `bildene spretter inn (${r.anim})`);
  await seed("lbbb", ["t1", "t3"]);
  r = await look("lbbb", "reduce");
  check(/^2 av 4 lag har lagbilde\..* Dere mangler fortsatt deres\.$/.test(r.txt), `eget lag uten bilde: «${r.txt}»`);
  check(r.tags.includes("📷 Dere mangler lagbilde"), "eget lag: «Dere mangler lagbilde»");
  check(r.anim === "" || r.anim === "none", `redusert bevegelse: står stille (${r.anim || "none"})`);
  await seed("lbcc", []);
  r = await look("lbcc", "reduce");
  check(!r.txt && !r.tags.some(Boolean), "alle har bilde: ingen telling");
  await seed("lbdd", ["t3"], { winner: "t4" });
  r = await look("lbdd", "reduce");
  check(!r.txt, "kåringen er avgjort: ingen telling");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
