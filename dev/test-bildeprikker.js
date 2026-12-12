// «Beste lagbilde» på tavla: når bilderaden er bredere enn kortet, står det prikker under. De viser hvor mange bilder det er og hvilke som synes, følger rullingen og hopper til et bilde ved trykk. Deres stemme er grønn, lederen gull. Skjult for skjermleser, og uten overgang med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, n, votes) => { const teams = {}, players = {}, photos = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Pilsprinsene", "👑"]].slice(0, n).forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 1, photo: J[k % 2] }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; photos["t" + (k + 1)] = { img: J[k % 2] }; });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players, photos, votes }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); await p.click('[data-tab="board"]'); await wait(900);
    await p.evaluate(() => document.getElementById("awardsec").scrollIntoView()); await wait(200); return [ctx, p]; };
  const st = p => p.evaluate(() => { const d = document.querySelector(".photorow + .prdots"); if (!d) return null; const r = d.previousElementSibling, rb = r.getBoundingClientRect();
    const figs = [...r.querySelectorAll("figure")].map(f => { const b = f.getBoundingClientRect(); return { t: f.dataset.t, seen: (Math.min(rb.right, b.right) - Math.max(rb.left, b.left)) / b.width }; });
    return { hidden: d.hidden, aria: d.getAttribute("aria-hidden"), n: d.children.length, nf: figs.length, on: [...d.children].map(i => i.classList.contains("on")), cls: [...d.children].map(i => i.dataset.t + ":" + i.className.trim()), figs, tr: getComputedStyle(d.children[0]).transitionProperty, w: [...d.children].map(i => i.getBoundingClientRect().width) }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("bpfire", 4, { t1: { 0: "t4" }, t2: { 0: "t3" }, t4: { 0: "t3" } });
    const [ctx, p] = await open("bpfire", rm); let r = await st(p);
    check(r && !r.hidden && r.n === r.nf && r.n === 4, `${tg}: én prikk per bilde under en rad som ikke får plass (${r && r.n})`);
    if (!r) { await ctx.close(); continue; }
    check(r.aria === "true", `${tg}: prikkene er skjult for skjermleser`);
    check(r.on.every((o, k) => o === (r.figs[k].seen > .6)), `${tg}: fylte prikker er bildene som synes (${r.on})`);
    check(r.on.some(Boolean) && r.on.some(o => !o), `${tg}: noen bilder synes og noen gjør ikke`);
    check(r.w.some(w => w > 14) && r.w.some(w => w < 9), `${tg}: synlige prikker strekker seg ut til en pille`);
    check(r.cls.some(c => /^t4:.*mv/.test(c)) && r.cls.some(c => /^t3:.*wn/.test(c)), `${tg}: deres stemme er grønn og lederen gull (${r.cls.join(" ")})`);
    check(rm === "reduce" ? !/width/.test(r.tr) : /width/.test(r.tr), `${tg}: ${rm === "reduce" ? "ingen overgang" : "prikkene glir"} (${r.tr})`);
    // Tap the last dot that isn't showing: the row scrolls to that picture.
    const k = r.on.lastIndexOf(false); await p.locator(".prdots i").nth(k).click(); await wait(rm === "reduce" ? 200 : 900);
    r = await st(p);
    check(r.figs[k].seen > .9 && r.on[k], `${tg}: trykk på prikk ${k + 1} viser det bildet (${r.figs[k].seen.toFixed(2)})`);
    // Scroll back by hand: the dots follow.
    await p.evaluate(() => { const r = document.querySelector(".photorow"); r.scrollLeft = 0; r.dispatchEvent(new Event("scroll")); }); await wait(200);
    r = await st(p); check(r.on[0] && !r.on[r.n - 1], `${tg}: prikkene følger når raden rulles tilbake`);
    await ctx.close();
  }
  // Two other photos fit: no dots.
  await seed("bptwo", 2, {}); { const [ctx, p] = await open("bptwo", "reduce"); const n = await p.locator(".prdots:not([hidden])").count(); check(n === 0, "to bilder som får plass: ingen prikker"); await ctx.close(); }
  // 320 px: still one dot per picture and nothing spills.
  await seed("bpfire", 4, {}); { const [ctx, p] = await open("bpfire", "reduce", 320); const r = await st(p), sw = await p.evaluate(() => document.documentElement.scrollWidth); check(r && !r.hidden && r.n === 4 && sw <= 320, "320 px: fire prikker og ingen sidelengs rulling"); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
