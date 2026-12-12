// Forsiden med «Større tekst» (100–200 %) på 375 px: «Pågår»-banneret deler ikke ord, koden i rundelista legger seg aldri over navnet,
// og med vanlig tekst står status og kode til høyre for navnet som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => { const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.mine", JSON.stringify([
      { id: "aaaaa", name: "Julebordrunden på Grünerløkka 2026", n: 9, createdAt: Date.now() - 3600e3, mode: "teams", st: "live", hole: 3 },
      { id: "bbbbb", name: "Fredagsgolf", n: 6, createdAt: Date.now() - 86400e3 * 3, mode: "ref", st: "done", hole: 6 },
      { id: "ccccc", name: "Bursdagsrunden til Marianne", n: 12, createdAt: Date.now() - 86400e3 * 20, mode: "teams", st: "done", hole: 12 }])); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1200);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(400);
    const r = await p.evaluate(() => {
      const split = el => { const out = []; [...el.childNodes].filter(n => n.nodeType === 3).forEach(n => { const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); if (new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size > 1) out.push(m[0]); } }); return out; };
      const rs = document.querySelector(".resume strong");
      const rows = [...document.querySelectorAll(".list-btn:has(>.gstat)")].map(bt => { const nm = bt.querySelector("strong"), rg = document.createRange(); rg.selectNodeContents(nm); const t = rg.getBoundingClientRect(), g = bt.querySelector(".gstat").getBoundingClientRect();
        const overlap = !(g.left >= t.right - 1 || g.top >= t.bottom - 1); return { name: nm.textContent, overlap, split: split(nm), beside: g.left >= t.right - 1 && g.top < t.bottom }; });
      return { resumeSplit: rs ? split(rs) : ["(mangler)"], rows, sw: document.documentElement.scrollWidth };
    });
    check(!r.resumeSplit.length, `${z} %: «Pågår»-banneret deler ikke ord ${r.resumeSplit.join(",")}`);
    check(r.rows.length === 3 && r.rows.every(x => !x.overlap), `${z} %: status og kode legger seg aldri over rundenavnet`);
    check(r.rows.every(x => !x.split.length), `${z} %: rundenavnene deles ikke midt i ord ${r.rows.flatMap(x => x.split).join(",")}`);
    check(r.sw <= 375, `${z} %: ingen sidelengs rulling`);
    if (z === 100) check(r.rows.every(x => x.beside), "vanlig tekst: status og kode står til høyre for navnet som før");
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
