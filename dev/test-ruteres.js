// «Rute» for a team mid-round (v547): every hole the team has played carries «Dere: X», the best one a gold star; the screen reader hears it; nothing before it is played.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const now = Date.now(), VW = +process.env.VW || 375;
  const holes = [["Tilt", 59.9139, 10.7522], ["Kulturhuset", 59.9145, 10.7490], ["Bar Boca", 59.9230, 10.7580], ["Himkok", 59.9170, 10.7560], ["Lorry", 59.9200, 10.7400]].map(([n, lat, lon]) => ({ name: n, drink: "Pils", par: 3, lat, lon }));
  await fetch(`${DB}/games/rresx.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Julebord-golf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 0, host: "hostdev", awards: [] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 3, holeAt: now - 900e3 }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 1 } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4, 2: 2 }, joinedAt: 1 }, b: { name: "Ida", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 4, 2: 3 }, ch: { 0: true }, joinedAt: 2 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4 }, joinedAt: 3 } } }) });
  const b = await chromium.launch(), errs = [];
  const open = async (team, reduce) => {
    const ctx = await b.newContext({ viewport: { width: VW, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: reduce ? "reduce" : "no-preference" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(t => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify("p1dev")); localStorage.setItem("pubgolf.age18", "true"); if (t) localStorage.setItem("pubgolf.team.rresx", JSON.stringify(t)); }, team);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-rresx"); await p.waitForTimeout(1300);
    await p.evaluate(() => { view.tab = "route"; rerender(); animateIn?.(); }); await p.waitForTimeout(150);
    return { p, ctx };
  };
  const tags = p => p.$$eval(".path .lvl", ls => ls.map(l => { const t = l.querySelector(".myres"), c = l.querySelector(".cap").getBoundingClientRect(); return { t: t?.textContent || "", cls: t?.className || "", label: l.querySelector(".node").getAttribute("aria-label"), anim: t ? getComputedStyle(t).animationName : "", out: t ? t.getBoundingClientRect().right > l.closest(".pathwrap").getBoundingClientRect().right || t.getBoundingClientRect().left < l.closest(".pathwrap").getBoundingClientRect().left : false }; }));
  let { p, ctx } = await open("t1");
  let ts = await tags(p);
  check(ts[0].t === "★Dere: −0,5" && /under/.test(ts[0].cls), "hull 1 (en klarte utfordringen): «Dere: −0,5» i grønt");
  check(ts[1].t === "Dere: +1" && /over/.test(ts[1].cls), "hull 2: «Dere: +1» i rødt");
  check(/best/.test(ts[0].cls) && /best/.test(ts[2].cls) && !/★/.test(ts[1].t) && ts.filter(t => /best/.test(t.cls)).length === 2, "beste hull får gullstjerne (delt mellom hull 1 og 3)");
  check(ts[3].t === "" && ts[4].t === "", "hull dere ikke har spilt har ingen merkelapp");
  check(/dere fikk −0,5 mot par, kveldens beste hull/.test(ts[0].label) && /dere fikk \+1 mot par/.test(ts[1].label), "skjermleser hører resultatet på hullet");
  check(ts.every(t => !t.out), "merkelappene holder seg innenfor kartet");
  check(ts[0].anim === "myrespop", "merkelappene spretter inn når fanen åpnes");
  await ctx.close();
  ({ p, ctx } = await open(null));
  ts = await tags(p);
  check(ts.every(t => !t.t), "tilskuer uten lag ser ingen «Dere»-merker");
  await ctx.close();
  ({ p, ctx } = await open("t1", true));
  ts = await tags(p);
  check(ts[0].t && ts.every(t => t.anim === "none" || !t.t), "redusert bevegelse: merkene står stille");
  await ctx.close();
  check(!errs.length, "ingen feil på siden " + errs.join(" | "));
  await b.close();
})();
