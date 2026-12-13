// Utfordring på hullet: når en stjerne trykkes på, flyter en «−1» opp fra knappen. Når siste spiller på laget får stjernen, sier en melding «Hele Bogeybanden klarte utfordringen! −1 hver» og skjermleseren hører det, fordi kortet med stempelet da ofte er rullet ut av syne. Å ta bort en stjerne gir ingen melding. Med redusert bevegelse vises ikke «−1».
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 })); holes[1].challenge = { type: "bar", text: "Ta en skål med bartenderen" };
  const seed = gid => put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 1 } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3 }, joinedAt: 0 }, b: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 1 }, c: { name: "Per", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 2 }, d: { name: "Siri", tid: "t2", team: "Skumtoppene", scores: { 0: 3 }, joinedAt: 0 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, team = "t1") => { const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return [ctx, p]; };
  const fly = (p, id) => p.evaluate(id => { const f = document.querySelector(`[data-rch="${id}"] .chfly`); return f ? { disp: getComputedStyle(f).display, anim: getComputedStyle(f).animationName, aria: f.getAttribute("aria-hidden"), label: f.closest("button").getAttribute("aria-label") } : null; }, id);
  const toastTxt = p => p.evaluate(() => { const t = document.getElementById("toast"); return t && !t.hidden ? t.textContent.trim() : ""; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("utst"); const [ctx, p] = await open("utst", rm);
    await p.click('[data-rch="a"]'); await wait(120);
    let f = await fly(p, "a");
    check(f && f.aria === "true" && f.label === "Utfordring klart for Kari", `${tg}: «−1» ligger i knappen, skjult for skjermleser`);
    check(f && (rm === "reduce" ? f.disp === "none" : f.disp !== "none" && f.anim === "chfly"), `${tg}: «−1» ${rm === "reduce" ? "vises ikke" : "flyter opp"} (${f && f.disp}/${f && f.anim})`);
    check(!/Hele/.test(await toastTxt(p)), `${tg}: én stjerne: ingen lagmelding`);
    await wait(1000); check(!(await fly(p, "a")), `${tg}: «−1» er borte etterpå`);
    await p.click('[data-rch="b"]'); await wait(300); await p.click('[data-rch="c"]'); await wait(300);
    const t = await toastTxt(p), sr = await p.evaluate(() => document.getElementById("srlive")?.textContent || "");
    check(t.includes("Hele Bogeybanden klarte utfordringen! −1 hver"), `${tg}: siste stjerne gir lagmelding (${t})`);
    check(/Per klarte utfordringen, minus én\. Hele laget klarte den/.test(sr), `${tg}: skjermleser hører det (${sr})`);
    // Taking a star away says nothing about the team.
    await wait(3500); await p.click('[data-rch="c"]'); await wait(300);
    check(!/Hele/.test(await toastTxt(p)) && !(await fly(p, "c")), `${tg}: å ta bort en stjerne gir ingen melding og ingen «−1»`);
    await ctx.close();
  }
  // A one-player team: no team message.
  await seed("utst"); { const [ctx, p] = await open("utst", "reduce", "t2"); await p.click('[data-rch="d"]'); await wait(300); check(!/Hele/.test(await toastTxt(p)), "lag med én spiller: ingen lagmelding"); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
