// Vertens «10 min til neste bar»: hos lagene som ikke har gått videre siden, står en nedtelling «⏰ Videre om 10 min» på hullkortet, som blir rød «Tid for neste bar!» når tiden er ute. Et lag som har gått videre etter varselet ser den ikke. Vertens knapp viser at nedtellingen går, og et nytt varsel krever to trykk. Med redusert bevegelse står chipen stille.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, feed = {}, t3at = 0) => put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 1, holeAt: Date.now() - 1800e3 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 1, holeAt: Date.now() - 1800e3 }, t3: { name: "Hole in Wine", emoji: "🐝", joinedAt: 2, ready: true, hole: 2, holeAt: t3at || Date.now() - 1800e3 } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 0 }, d: { name: "Siri", tid: "t2", team: "Skumtoppene", scores: { 0: 3 }, joinedAt: 0 }, e: { name: "Nils", tid: "t3", team: "Hole in Wine", scores: { 0: 3, 1: 3 }, joinedAt: 0 } }, feed });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, t, rm, host = false) => { const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t, host]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); if (host) localStorage.setItem("pubgolf.dev", '"hostdev"'); }, [gid, t, host]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return [ctx, p]; };
  const chip = p => p.evaluate(() => { const c = document.querySelector("#refhead .hcall"); return c && { text: c.textContent.trim(), due: c.classList.contains("due"), inn: c.classList.contains("in"), anim: getComputedStyle(c).animationName, role: c.getAttribute("role") }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("vvar");
    const [ch, h] = await open("vvar", "t1", rm, true), [co, o] = await open("vvar", "t2", rm);
    check(!(await chip(o)), `${tg}: uten varsel: ingen nedtelling`);
    await h.click("#hostcall"); await wait(2400);
    let r = await chip(o);
    check(r && r.text === "⏰ Videre om 10 min" && !r.due && r.role === "timer", `${tg}: laget ser nedtellingen på hullkortet (${r && r.text})`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.inn && r.anim === "hcallin"), `${tg}: chipen ${rm === "reduce" ? "står stille" : "spretter inn"} (${r && r.anim})`);
    const hb = await h.evaluate(() => { const b = document.getElementById("hostcall"); return { t: b.textContent.trim(), sent: b.classList.contains("sent") }; });
    check(hb.sent && hb.t === "✓ Sendt · lagene ser nedtellingen", `${tg}: vertens knapp viser at nedtellingen går (${hb.t})`);
    await ch.close(); await co.close();
  }
  // Time is up: red «Tid for neste bar!». A team that moved on after the call sees nothing.
  const call = at => ({ c1: { at, text: "Verten: 10 minutter til neste bar!", emo: "⏰", kind: "cheer", team: "t1", dev: "hostdev" } });
  await seed("vvar2", call(Date.now() - 11 * 60000), Date.now() - 5 * 60000);
  { const [ctx, p] = await open("vvar2", "t2", "no-preference"); const r = await chip(p); check(r && r.due && r.text === "⏰ Tid for neste bar!" && r.anim === "hcalldue", `tiden er ute: rød «Tid for neste bar!» (${r && r.text})`); await ctx.close(); }
  { const [ctx, p] = await open("vvar2", "t3", "reduce"); check(!(await chip(p)), "laget som gikk videre etter varselet ser ingen nedtelling"); await ctx.close(); }
  await seed("vvar3", call(Date.now() - 4 * 60000));
  { const [ctx, p] = await open("vvar3", "t2", "reduce"); const r = await chip(p); check(r && r.text === "⏰ Videre om 6 min" && !r.inn, `lastet side midt i: «Videre om 6 min» uten å sprette (${r && r.text})`); await ctx.close(); }
  // The host asks before starting it over.
  { const [ctx, p] = await open("vvar3", "t1", "reduce", true); await p.click("#hostcall"); await wait(300);
    let t = await p.locator("#hostcall").textContent(); check(/Trykk igjen for å starte den på nytt/.test(t), `nytt varsel: første trykk spør (${t.trim()})`);
    await p.click("#hostcall"); await wait(1200); const f = Object.values(await get("games/vvar3/feed") || {}).filter(x => x.text === "Verten: 10 minutter til neste bar!").length; check(f === 2, `andre trykk sender et nytt varsel (${f})`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
