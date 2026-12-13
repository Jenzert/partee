// Føring på hullet: når tre eller flere skal føres og noen allerede er ført, er den første som mangler merket «Neste» med gull kant. Når den blir ført, hopper merket videre til neste. Ingen merke før første føring, når alle er ført, eller på lag med to. Merket glir inn, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seedRef = (gid, done) => { const players = {}; ["Kari", "Ola", "Per", "Siri", "Nils"].forEach((n, k) => players["p" + k] = { name: n, team: "", tid: "", scores: { 0: 3, ...(k < done ? { 1: 3 } : {}) }, joinedAt: k });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "ref", status: "live", current: 1, startedAt: Date.now() - 3600e3, host: "hostdev", ref: "p0" }, players }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, team) => { const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); localStorage.setItem("pubgolf.cer." + g, "1"); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return [ctx, p]; };
  const st = p => p.evaluate(() => { const n = [...document.querySelectorAll(".refrow.next")]; return { ids: n.map(r => r.dataset.pid), tag: n[0]?.querySelector(".nexttag")?.textContent, inn: !!n[0]?.classList.contains("nextin"), anim: n[0] ? getComputedStyle(n[0]).animationName : "" }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seedRef("nspa", 2); const [ctx, p] = await open("nspa", rm);
    let r = await st(p);
    check(r.ids.join() === "p2" && r.tag === "Neste" && !r.inn, `${tg}: Per er neste, uten å gli inn ved lasting (${r.ids})`);
    await p.click('.refrow[data-pid="p2"] [data-rs][data-d="1"]'); await wait(250);
    r = await st(p);
    check(r.ids.join() === "p3", `${tg}: etter føring hopper merket til Siri (${r.ids})`);
    check(rm === "reduce" ? r.anim === "none" : r.inn && r.anim === "nextin", `${tg}: merket ${rm === "reduce" ? "står stille" : "glir inn"} (${r.anim})`);
    await ctx.close();
  }
  await seedRef("nspb", 0); { const [ctx, p] = await open("nspb", "reduce"); const r = await st(p); check(!r.ids.length, "før første føring: ingen merke"); await ctx.close(); }
  await seedRef("nspc", 5); { const [ctx, p] = await open("nspc", "reduce"); const r = await st(p); check(!r.ids.length, "alle ført: ingen merke"); await ctx.close(); }
  // A team of two: no mark.
  await put("games/nspd", { meta: { name: "F", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "x" }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 1 }, t2: { name: "B", emoji: "🦊", joinedAt: 1, ready: true, hole: 1 } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3 }, joinedAt: 0 }, b: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 1 }, c: { name: "X", tid: "t2", team: "B", scores: { 0: 3 }, joinedAt: 0 } } });
  { const [ctx, p] = await open("nspd", "reduce", "t1"); const r = await st(p); check(!r.ids.length, "lag med to: ingen merke"); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
