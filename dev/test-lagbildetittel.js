// v602: the photo reminder's heading never runs in under its button (it did at 360 and 375 px).
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 360, 375, 414]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 760 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); localStorage.setItem("pubgolf.team.livexx", '"t2"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-livexx"); await wait(1800);
    const r = await p.evaluate(() => { const s = document.querySelector(".picremind strong"); if (!s) return null; const t = s.getBoundingClientRect(), bt = document.querySelector("#picnow").getBoundingClientRect(); return { over: s.scrollWidth - s.clientWidth, gap: bt.left - t.right }; });
    check(r && r.over <= 0 && r.gap >= 0, `${w} px: overskriften får plass før knappen ${JSON.stringify(r)}`);
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
