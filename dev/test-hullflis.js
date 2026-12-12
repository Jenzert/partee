// Hull-flisen («HULL 2 AV 3») med vanlig og stor tekst: alt står inne i flisen, og med vanlig tekst er den like stor som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Lorry", 3], ...Array.from({ length: 9 }, (_, i) => ["Bar " + i, 3])].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {}; ["Bogeybanden", "Skumtoppene"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: ["🐸", "🦊"][k], joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "A" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
  await put("games/flisx", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const w of [320, 375]) for (const z of [100, 150]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.flisx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-flisx"); await wait(2200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(300);
    const r = await p.evaluate(() => { const t = document.querySelector(".holeno"), tb = t.getBoundingClientRect();
      const kids = [...t.children].map(c => { const rg = document.createRange(); rg.selectNodeContents(c); const k = rg.getBoundingClientRect(); return k.left >= tb.left + 2 && k.right <= tb.right - 2 && k.top >= tb.top + 2 && k.bottom <= tb.bottom - 2; });
      return { w: tb.width, h: tb.height, inside: kids.every(Boolean), n: kids.length, sw: document.documentElement.scrollWidth }; });
    check(r.n === 3 && r.inside, `${w} px, ${z} %: «Hull», tallet og «av 12» står inne i flisen (${Math.round(r.w)}×${Math.round(r.h)})`);
    if (z === 100) check(Math.round(r.w) === 66, `${w} px: med vanlig tekst er flisen like bred som før`);
    check(r.sw <= w, `${w} px, ${z} %: ingen sidelengs rulling`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
