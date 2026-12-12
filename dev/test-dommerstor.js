// Dommerfanen med 6 spillere og «Større tekst» (100–200 %) på 375 px: lagnavnet kuttes ikke, snittet står på samme linje,
// maskoten holder seg i merket sitt, og med vanlig tekst er alt som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = Array.from({ length: 9 }, (_, i) => ({ name: ["Tilt", "Boca", "Kniven", "Lorry", "Schouskjelleren", "Café Sara", "Bar Robinet", "Grünerhagen", "Hytta"][i], par: 3, drink: "Pils" }));
  const names = ["Kristoffer", "Marianne", "Jens", "Kari", "Øyvind", "Sigrid"], players = {};
  names.forEach((n, k) => players["p" + k] = { name: n, team: ["Bogeybanden", "Skumtoppene", "Hole in Wine"][k % 3], scores: Object.fromEntries([0, 1, 2, 3].map(i => [i, 2 + ((i + k) % 3)])), joinedAt: k });
  await fetch(DB + "/games/domstx.json", { method: "PUT", body: JSON.stringify({ meta: { name: "Runden", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), host: "refdev", current: 4 }, players }) });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.dev", '"refdev"'); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-domstx"); await wait(2200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` });
    for (let k = 0; k < 8 && !(await p.$("#refnext") && !(await p.$("#sheetbg"))); k++) { const g = p.locator("#teego"); if (await g.count()) await g.click().catch(() => {}); await wait(600); }
    await wait(400);
    const r = await p.evaluate(() => [...document.querySelectorAll(".refteam .teamhead")].map(h => { const s = h.querySelector("strong"), sc = h.querySelector(".tscore"), bd = h.querySelector(".badge");
      const sr = s.getBoundingClientRect(), cr = sc?.getBoundingClientRect();
      return { name: s.textContent, cut: s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 6, dbg: [s.scrollWidth, s.clientWidth, s.scrollHeight, s.clientHeight].join("/"), fs: parseFloat(getComputedStyle(s).fontSize), sameRow: !cr || Math.abs((cr.top + cr.bottom) / 2 - (sr.top + sr.bottom) / 2) < 20, emo: parseFloat(getComputedStyle(bd).fontSize) <= bd.getBoundingClientRect().width - 8 }; }));
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    check(r.length === 3 && r.every(t => !t.cut), `${z} %: ingen lagnavn kuttes (${r.map(t => t.name + " " + t.fs.toFixed(1) + (t.cut ? " KUTTET " + t.dbg : "")).join(", ")})`);
    check(r.every(t => t.sameRow), `${z} %: snittet står på samme linje som lagnavnet`);
    check(r.every(t => t.emo), `${z} %: maskoten holder seg inne i merket`);
    check(sw <= 375, `${z} %: ingen sidelengs rulling`);
    if (z === 100) check(r.every(t => Math.abs(t.fs - 19.2) < .2), "med vanlig tekst har lagnavnene samme størrelse som før");
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
