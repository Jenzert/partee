// v571: under en kåring står det hvem dere stemte på og at dere kan bytte («Dere stemte på 🦊 Skumtoppene. Trykk på et annet bilde for å bytte.»), i stedet for å be dere stemme på nytt. Før stemmen: en kort veiledning, også på kåringer uten bilde. Haken spretter inn ved ny stemme, står stille med redusert bevegelse. Borte når kåringen er avgjort.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  const holes = ["Tilt", "Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, votes, awards) => { const teams = {}, players = {};
    [["t1", "Bogeybanden", "🐸"], ["t2", "Skumtoppene", "🦊"], ["t3", "Humlene", "🐝"]].forEach(([id, name, emoji], k) => {
      teams[id] = { name, emoji, joinedAt: k, ready: true, hole: 2, done: true, photo: J }; players[id + "p"] = { name: id + "p", tid: id, team: name, scores: { 0: 3, 1: 3 }, joinedAt: 0 }; });
    return put("games/" + gid, { meta: { name: "Julebordgolf", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, host: "x",
      awards: awards || [{ title: "Beste lagbilde", bonus: 2, winner: "" }, { title: "Beste antrekk", bonus: 1, winner: "" }] }, teams, players, votes }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(900); return [ctx, p]; };
  const read = p => p.evaluate(() => [...document.querySelectorAll(".award")].map(a => ({ hint: a.querySelector(".phint")?.textContent.trim() || "", voted: (a.querySelector(".myvoted")?.textContent.replace(/\s+/g, " ").trim() || "").replace(/^✓ ?/, "✓ "), anim: a.querySelector(".myvoted i") ? getComputedStyle(a.querySelector(".myvoted i")).animationName : "" })));
  await seed("msaa", {});
  let [ctx, p] = await open("msaa", "no-preference");
  let r = await read(p);
  check(/Trykk på bildet dere liker best/.test(r[0].hint) && !r[0].voted, `før stemme, bilde: «${r[0].hint}»`);
  check(r[1].hint === "Trykk på laget dere vil gi kåringen. Eget lag er ikke med." && !r[1].voted, `før stemme, antrekk: «${r[1].hint}»`);
  await p.click('.award [data-vote="1"][data-t="t3"]'); await wait(200);
  r = await read(p);
  check(r[1].voted === "✓ Dere stemte på 🐝 Humlene. Trykk på et annet lag for å bytte." && !r[1].hint, `etter stemme, antrekk: «${r[1].voted}»`);
  check(r[1].anim === "mvpop", `haken spretter inn (${r[1].anim})`);
  await ctx.close();
  await seed("msbb", { t1: { 0: "t2" } });
  [ctx, p] = await open("msbb", "reduce");
  r = await read(p);
  check(r[0].voted === "✓ Dere stemte på 🦊 Skumtoppene. Trykk på et annet bilde for å bytte." && !r[0].hint, `stemt på bilde: «${r[0].voted}»`);
  check(r[0].anim === "none", `redusert bevegelse: står stille (${r[0].anim})`);
  const vis = await p.evaluate(() => { const e = document.querySelector(".myvoted"), r = e.getBoundingClientRect(), a = e.closest(".award").getBoundingClientRect(); return r.right <= a.right + 1 && r.left >= a.left - 1; });
  check(vis, "linja står innenfor kortet");
  await ctx.close();
  await seed("mscc", { t1: { 0: "t2", 1: "t3" }, t2: { 0: "t3", 1: "t3" }, t3: { 0: "t2", 1: "t2" } });
  [ctx, p] = await open("mscc", "reduce");
  r = await read(p);
  check(!r[0].voted && !r[0].hint && !r[1].voted && !r[1].hint, "alle har stemt, avgjort: ingen veiledning");
  await ctx.close();
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
