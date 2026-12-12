// Kåringslisten på smale skjermer: tittelen går ikke inn under bonusmerket, og lange lagnavn krymper i stedet for å deles midt i ordet.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const teams = {}, players = {};
  [["t1", "Bogeybanden fra Grünerløkka", "🐸", [2, 2]], ["t2", "Skumtoppene", "🦊", [3, 2]], ["t3", "Hole in Wine og venner", "🐝", [3, 3]], ["t4", "Parkeringsplassen", "🦉", [4, 3]]].forEach(([tid, name, emoji, sc], k) => { teams[tid] = { name, emoji, joinedAt: k, ready: true, hole: 1, done: true }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { 0: sc[0], 1: sc[1] }, joinedAt: 1 }; });
  await put("games/karx", { meta: { name: "Julebordrunden", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, endedAt: Date.now(), host: "hostdev", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "t3" }, { title: "Beste antrekk", bonus: 1, winner: "t1" }, { title: "Mest sjarmerende tap", bonus: 1, winner: "t4" }] }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const w of [320, 375]) for (const z of [100, 150]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.karx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-karx");
    await p.waitForSelector(".awstep", { timeout: 15000 }); await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(300);
    const r = await p.evaluate(() => {
      const c = document.querySelector(".ceremony"), rows = [...document.querySelectorAll(".awrow:not(.pic)")];
      const clash = rows.filter(row => { const rg = document.createRange(); rg.selectNodeContents(row.querySelector("small")); const s = rg.getBoundingClientRect(), bn = row.querySelector(".awbon").getBoundingClientRect(); return s.right > bn.left + 4 && s.top < bn.bottom; }).length;
      const park = rows.find(row => /Parkeringsplassen/.test(row.textContent)).querySelector("b");
      const lh = parseFloat(getComputedStyle(park).lineHeight), lines = Math.round(park.getBoundingClientRect().height / lh);
      const split = []; rows.forEach(row => { const tn = [...row.querySelector("b").childNodes].filter(n => n.nodeType === 3); tn.forEach(n => { const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); if (new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size > 1) split.push(m[0]); } }); });
      return { split, sw: c.scrollWidth, cw: c.clientWidth, clash, lines, fs: parseFloat(getComputedStyle(park).fontSize), lw: park.classList.contains("lw") };
    });
    check(!r.split.length, `${w} px, ${z} %: ingen lagnavn deles midt i ordet ${r.split.join(",")}`);
    check(r.sw <= r.cw, `${w} px, ${z} %: ingen sidelengs rulling (${r.sw}/${r.cw})`);
    check(r.clash === 0, `${w} px, ${z} %: kåringstittelen går ikke inn under bonusmerket`);
    check(r.lw && r.lines === 1 && r.fs >= 12.8, `${w} px, ${z} %: «Parkeringsplassen» står på én linje (${r.fs}px)`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
