// v582: two buttons side by side in a sheet share the full width. «Ta et nytt» / «Bruk bildet ✓» after a team photo, and «Vis vei» / «Vi går!» on the next tee, used to hug their text and leave a gap.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const now = Date.now();
  const holes = [{ name: "Tilt", drink: "Pils", par: 3, lat: 59.9139, lng: 10.7522 }, { name: "Boca", drink: "Pils", par: 3, lat: 59.9165, lng: 10.759 }];
  const b = await chromium.launch(), errs = [];
  for (const vw of [375, 320]) {
    const gid = "akn" + vw;
    await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Knapper", createdAt: now, startedAt: now - 600e3, holes, mode: "teams", status: "live", current: 0, host: "x", awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1, ready: true }, t2: { name: "Slurkene", emoji: "🦊", hole: 0, joinedAt: 2, ready: true } }, players: { p1: { name: "Jens", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Ola", tid: "t2", scores: {}, joinedAt: 2 } } }) });
    const ctx = await b.newContext({ viewport: { width: vw, height: vw === 375 ? 812 : 640 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1500);
    const row = sel => p.evaluate(sel => { const a = document.querySelector(sel), r = a.parentElement.getBoundingClientRect(), bs = [...a.parentElement.children].map(c => { const q = c.getBoundingClientRect(); return { l: q.left, r: q.right, w: q.width, h: q.height, sw: c.scrollWidth, cw: c.clientWidth, txt: c.textContent.trim() }; });
      return { rl: r.left, rr: r.right, bs }; }, sel);
    const fits = (r, t) => {
      const [a, c] = r.bs, gap = c.l - a.r;
      check(Math.abs(a.l - r.rl) < 1.5 && Math.abs(c.r - r.rr) < 1.5 && gap >= 6 && gap <= 14, `${vw} px, ${t}: knappene fyller hele bredden (${Math.round(a.l)}–${Math.round(c.r)} av ${Math.round(r.rl)}–${Math.round(r.rr)})`);
      check(r.bs.every(x => x.sw <= x.cw + 1 && x.h < 70), `${vw} px, ${t}: teksten får plass på én linje (${r.bs.map(x => x.txt + " " + Math.round(x.w)).join(" | ")})`);
    };
    await p.evaluate(() => previewPhoto(data.G, data.G.byId.t1, "data:image/gif;base64,R0lGODlhAQABAAAAACw=")); await wait(600);
    fits(await row("#picuse"), "forhåndsvisning av lagbildet");
    await p.click("#sheetclose"); await wait(500);
    await p.evaluate(() => nextTee(data.G.gid, "t1", 1)); await wait(700);
    fits(await row("#teego"), "neste tee");
    await ctx.close();
  }
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
