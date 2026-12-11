// Et lag uten lagbilde får det store påminnelseskortet på de første hullene, og deretter bare en rolig chip
// «🏆 Lagbilde −2» ved barens andre chips. Chipen åpner kameraet, forsvinner når bildet er tatt, og vises aldri samtidig med kortet.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const holes = ["Tilt", "Boca", "Kniven", "Lorry", "Bohemen"].map(name => ({ name, drink: "Pils", par: 3 }));
const seed = (hole, awards = [{ title: "Beste lagbilde", bonus: 2, winner: "" }]) => { const teams = {}, players = {}; ["Bogeybanden", "Skumtoppene"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: ["🐸", "🦊"][k], joinedAt: k, ready: true, hole }; players["p" + k] = { name: "A" + k, tid: "t" + (k + 1), team: name, scores: Object.fromEntries([...Array(hole)].map((_, i) => [i, 3])), joinedAt: 1 }; });
  return put("games/lchip", { meta: { name: "Fredagsrunden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev", awards }, teams, players }); };
(async () => {
  const b = await chromium.launch(), W = +(process.env.VW || 360);
  const ctx = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.lchip", '"t1"'); });
  const p = await ctx.newPage();
  const state = () => p.evaluate(() => ({ card: !!document.querySelector(".picremind"), chip: document.querySelector("#lbchip")?.innerText.replace(/\s+/g, " ").trim() || "", over: document.documentElement.scrollWidth > innerWidth }));
  await seed(1); await p.goto("http://localhost:8080/#g-lchip"); await wait(1800);
  let s = await state(); ok(s.card && !s.chip, "hull 2: det store kortet, ingen chip i tillegg");
  await p.click("#picoff"); await wait(400); s = await state(); ok(!s.card && /Lagbilde −2/.test(s.chip), "kortet skjult: påminnelsen krymper til en chip");
  await seed(3); await p.reload(); await wait(1800); s = await state();
  ok(!s.card && s.chip === "🏆 Lagbilde −2", `hull 4: bare chipen («${s.chip}»)`); ok(!s.over, "chipen får plass uten at siden renner over");
  const st = await p.evaluate(() => { const c = document.querySelector("#lbchip"), cs = getComputedStyle(c); return { dash: cs.borderStyle, anim: cs.animationName }; });
  ok(st.dash === "dashed" && (st.anim === "none" || !st.anim), "chipen er rolig: stiplet kant, ingen blinking");
  const fc = p.waitForEvent("filechooser", { timeout: 3000 }).catch(() => null); await p.click("#lbchip"); ok(!!(await fc), "chipen åpner kameraet");
  const J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  await put("games/lchip/teams/t1/photo", J); await wait(1500); s = await state(); ok(!s.chip, "chipen forsvinner når laget har lagbilde");
  await seed(3, [{ title: "Beste lagbilde", bonus: 2, winner: "t2" }]); await p.reload(); await wait(1800); s = await state(); ok(!s.chip, "ingen chip når kåringen er avgjort");
  await seed(3, [{ title: "Beste antrekk", bonus: 1, winner: "" }]); await p.reload(); await wait(1800); s = await state(); ok(!s.chip, "ingen chip uten lagbilde-kåring");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
