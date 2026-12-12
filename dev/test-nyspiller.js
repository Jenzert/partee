// «Ny spiller»-raden på «Vårt lag» med «Større tekst»: plassholderen kuttes ikke, knappen får plass, og med vanlig tekst står felt og knapp på én linje som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  await put("games/nyspx", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1 } }, players: { p1: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 } } });
  const b = await chromium.launch(), errs = [];
  for (const w of [320, 375]) for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.nyspx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-nyspx"); await wait(2000);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(300);
    const r = await p.evaluate(() => { const i = document.querySelector("#in-mate"), bt = document.querySelector("#addmate button"), f = document.querySelector("#addmate").getBoundingClientRect();
      const cs = getComputedStyle(i), c = document.createElement("canvas").getContext("2d"); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const need = c.measureText(i.placeholder).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); const ir = i.getBoundingClientRect(), br = bt.getBoundingClientRect();
      return { fits: ir.width >= need - 1, need: Math.round(need), iw: Math.round(ir.width), btnIn: br.right <= f.right + 1 && br.left >= f.left - 1, oneRow: Math.abs(ir.top - br.top) < 12, sw: document.documentElement.scrollWidth }; });
    check(r.fits, `${w} px, ${z} %: «Ny spiller» kuttes ikke (${r.iw}/${r.need} px)`);
    check(r.btnIn && r.sw <= w, `${w} px, ${z} %: «Legg til» står inne i kortet, ingen sidelengs rulling`);
    if (z === 100) check(r.oneRow, `${w} px: vanlig tekst gir felt og knapp på én linje som før`);
    await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0); })();
