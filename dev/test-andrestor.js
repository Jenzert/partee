// «De andre lagene» med stor tekst: et vanlig lagnavn krymper litt i stedet for å kuttes, med vanlig tekst er det uendret, og et svært langt navn får fortsatt «…».
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Lorry", 3]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {}; ["Bogeybanden", "Skumtoppene", "Supercalifragilistiskekspialidosiøse"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: ["🐸", "🦊", "🐝"][k], joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "A" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 + k }, joinedAt: 1 }; });
  await put("games/andstr", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const w of [320, 375]) for (const z of [100, 150]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.andstr", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-andstr"); await wait(2200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(300);
    const r = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".other .grow strong")].map(s => [s.textContent.slice(0, 5), { cut: s.scrollWidth > s.clientWidth + 1, fs: parseFloat(getComputedStyle(s).fontSize), rem: parseFloat(getComputedStyle(document.documentElement).fontSize) }])));
    const sk = r.Skumt, su = r.Super;
    check(sk && !sk.cut, `${w} px, ${z} %: «Skumtoppene» kuttes ikke`);
    if (z === 100) check(sk && Math.abs(sk.fs - sk.rem) < .5, `${w} px: vanlig tekst gir samme størrelse som før (${sk?.fs}px)`);
    check(su && su.fs >= su.rem * .8 - .5, `${w} px, ${z} %: et svært langt navn blir ikke mindre enn lesbart (${su?.fs}px)`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
