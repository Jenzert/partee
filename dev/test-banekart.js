// Banekartet på «Rute» med «Større tekst»: skiltene vokser til 125 % og stopper der, så de ikke legger seg oppå hverandre eller deler ord.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Schouskjelleren Mikrobryggeri", 3], ["Boca", 2], ["Lorry", 3]].map(([name, par]) => ({ name, drink: "Pils 0,5", par }));
  const teams = {}, players = {}; ["Bogeybanden", "Skumtoppene"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: ["🐸", "🦊"][k], joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "A" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
  await put("games/kartx", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.kartx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-kartx"); await wait(2200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` });
    await p.locator("#tabs button", { hasText: "Rute" }).click(); await wait(900);
    const r = await p.evaluate(() => {
      const caps = [...document.querySelectorAll(".lvl .cap")].map(c => c.getBoundingClientRect());
      let overlap = 0; for (let i = 0; i < caps.length; i++) for (let j = i + 1; j < caps.length; j++) { const a = caps[i], b = caps[j]; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) overlap++; }
      const split = []; document.querySelectorAll(".lvl .cap strong").forEach(s => [...s.childNodes].filter(n => n.nodeType === 3).forEach(n => { const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); if (new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size > 1) split.push(m[0]); } }));
      return { n: caps.length, overlap, split, fs: parseFloat(getComputedStyle(document.querySelector(".lvl .cap strong")).fontSize), sw: document.documentElement.scrollWidth };
    });
    check(r.n === 3 && r.overlap === 0, `${z} %: skiltene på kartet legger seg ikke oppå hverandre`);
    check(!r.split.length, `${z} %: ingen barnavn deles midt i ordet ${r.split.join(",")}`);
    check(r.fs <= 20.1 && r.sw <= 375, `${z} %: skriften på kartet stopper på 125 % (${r.fs}px), ingen sidelengs rulling`);
    if (z === 100) check(Math.abs(r.fs - 13.76) < .2, `vanlig tekst: kartet er som før (${r.fs}px)`);
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
