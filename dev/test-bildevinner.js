// «Beste lagbilde» etter kvelden: når kåringen er avgjort, åpner bilderaden på vinnerbildet med et gullbånd «Vinner», og i stedet for «Trykk på bildet dere liker best» står det hvordan det gikk for laget med mobilen: «Dere vant med 2 av 3 stemmer!» i gull, «Dere fikk 1 stemme. Skumtoppene vant …», eller bare vinneren for tilskuere. Mens det ennå stemmes, er alt som før. Båndet stemples inn, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, status, votes) => { const teams = {}, players = {}, photos = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 3, done: status === "done", photo: J[k % 2] }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 + k, 1: 3, 2: 2 + k }, joinedAt: 1 }; photos["t" + (k + 1)] = { img: J[k % 2] }; });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status, startedAt: Date.now() - 3 * 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players, photos, votes }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, team, rm) => { const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1500);
    if (!(await p.locator("#awardsec").count())) { await p.click('[data-tab="board"]'); await wait(900); }
    await p.evaluate(() => document.getElementById("awardsec").scrollIntoView()); await wait(300); return [ctx, p]; };
  const st = p => p.evaluate(() => { const a = document.querySelector(".award.picaw"); const figs = [...a.querySelectorAll(".photorow figure")];
    const rib = a.querySelector(".winrib"), res = a.querySelector(".awres");
    return { first: figs[0]?.dataset.t, rib: rib && { on: rib.closest("figure").dataset.t, aria: rib.getAttribute("aria-hidden"), anim: getComputedStyle(rib).animationName }, own: figs.some(f => f.classList.contains("own")),
      res: res && { text: res.textContent.replace(/\s+/g, " ").trim(), won: res.classList.contains("won"), anim: getComputedStyle(res).animationName }, hint: !!a.querySelector(".phint") }; });
  const all = { t1: { 0: "t2" }, t3: { 0: "t2" }, t2: { 0: "t1" } };
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("bvin", "done", all);
    { const [ctx, p] = await open("bvin", "t2", rm); const r = await st(p);
      check(r.first === "t2" && r.rib && r.rib.on === "t2" && r.rib.aria === "true", `${tg}: vinnerlaget: raden åpner på vinnerbildet med «Vinner»-bånd (${r.first})`);
      check(r.res && r.res.won && r.res.text === "Dere vant med 2 av 3 stemmer! −2 slag er trukket fra totalen." && !r.hint, `${tg}: vinnerlaget får «Dere vant» i gull (${r.res && r.res.text})`);
      check(!r.own, `${tg}: eget vinnerbilde er ikke dempet`);
      check(rm === "reduce" ? r.rib.anim === "none" && r.res.anim === "none" : r.rib.anim === "winrib" && r.res.anim === "awreswon", `${tg}: båndet ${rm === "reduce" ? "står stille" : "stemples inn"} (${r.rib.anim}/${r.res.anim})`);
      await ctx.close(); }
    { const [ctx, p] = await open("bvin", "t1", rm); const r = await st(p);
      check(r.first === "t2" && r.rib && r.rib.on === "t2", `${tg}: taperlag: raden åpner også på vinneren (${r.first})`);
      check(r.res && !r.res.won && r.res.text === "Dere fikk 1 stemme. Skumtoppene vant med 2 av 3 stemmer." && !r.hint, `${tg}: taperlaget ser sine stemmer og vinneren (${r.res && r.res.text})`);
      await ctx.close(); }
  }
  { const [ctx, p] = await open("bvin", "t3", "reduce"); const r = await st(p); check(r.res && r.res.text === "Dere fikk ingen stemmer denne gangen. Skumtoppene vant med 2 av 3 stemmer.", `lag uten stemmer (${r.res && r.res.text})`); await ctx.close(); }
  { const [ctx, p] = await open("bvin", null, "reduce"); const r = await st(p); check(r.res && r.res.text === "🦊 Skumtoppene vant med 2 av 3 stemmer." && r.first === "t2", `tilskuer ser vinneren (${r.res && r.res.text})`); await ctx.close(); }
  // Still voting (live, or done with a team missing): the old hint, own photo last, no ribbon.
  await seed("bvin2", "live", { t1: { 0: "t2" }, t3: { 0: "t2" } });
  { const [ctx, p] = await open("bvin2", "t2", "reduce"); const r = await st(p); check(!r.rib && !r.res && r.hint && r.first !== "t2", `mens det stemmes: hint, eget bilde sist og ingen bånd (${r.first})`); await ctx.close(); }
  await seed("bvin3", "done", { t1: { 0: "t2" }, t3: { 0: "t2" } });
  { const [ctx, p] = await open("bvin3", "t1", "reduce"); const r = await st(p); check(!r.rib && !r.res, "ferdig, men ett lag mangler stemme: ikke avgjort ennå"); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
