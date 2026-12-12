// Lagmerkene (maskot-emojien i firkanten) med «Større tekst»: emojien står inne i merket på «Vårt lag», «Lagene» og dommerkortene, og med vanlig tekst er alt som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Lorry", 3]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {}; ["Bogeybanden fra Grünerløkka", "Skumtoppene"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: ["🐸", "🦊"][k], joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "Spiller" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
  await put("games/merkx", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.merkx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-merkx"); await wait(2200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` });
    await p.locator("#tabs button", { hasText: "Lagene" }).click(); await wait(900);
    const r = await p.evaluate(() => [...document.querySelectorAll(".badge:not(.photo)")].filter(bd => bd.offsetParent).map(bd => ({ cls: bd.className, fs: parseFloat(getComputedStyle(bd).fontSize), w: bd.getBoundingClientRect().width })));
    check(r.length >= 3 && r.every(x => x.fs <= x.w - 8), `${z} %: maskotene står inne i merkene (${r.map(x => Math.round(x.fs) + "/" + Math.round(x.w)).join(", ")})`);
    if (z === 100) check(r.filter(x => /big/.test(x.cls)).every(x => Math.abs(x.fs - 30.4) < .2), "vanlig tekst: de store merkene har samme emoji-størrelse som før");
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
