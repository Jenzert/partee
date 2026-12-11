// iOS-appen føles som en app: buzz() blir ekte haptikk, statuslinja skifter farge over de grønne fullskjermøyeblikkene,
// og en kald oppstart midt i en runde går rett tilbake til runden. På nettet er alt som før.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  await put("games/natx", { meta: { name: "Fredagsrunden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2, ready: true, hole: 1 } }, players: { p1: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", team: "Skumtoppene", scores: { 0: 2 }, joinedAt: 1 } } });
  const b = await chromium.launch(), W = +(process.env.VW || 360);
  const mk = async native => { const ctx = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(n => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team.natx", '"t1"'); localStorage.setItem("pubgolf.cer.natx", "true"); localStorage.setItem("pubgolf.mine", JSON.stringify([{ id: "natx", name: "Fredagsrunden", n: 3, createdAt: Date.now(), mode: "teams", st: "live", hole: 2 }]));
      window.__h = []; window.__sb = [];
      if (n) window.Capacitor = { isNativePlatform: () => true, Plugins: { Haptics: { impact: o => { __h.push("impact:" + o.style); return Promise.resolve(); }, notification: o => { __h.push("note:" + o.type); return Promise.resolve(); } }, StatusBar: { setStyle: o => { __sb.push(o.style); return Promise.resolve(); } } } };
    }, native); return ctx; };
  // The web: home with the «Fortsett» card, no haptics plugin calls.
  let ctx = await mk(false), p = await ctx.newPage(); await p.goto("http://localhost:8080/"); await wait(2500);
  ok(await p.evaluate(() => !!document.querySelector(".resume") && !document.querySelector("#tabs:not([hidden])")), "nettet: kald oppstart viser forsiden med «Fortsett»");
  await ctx.close();
  // The app: straight back into the round.
  ctx = await mk(true); p = await ctx.newPage(); await p.goto("http://localhost:8080/"); await wait(3000);
  ok(await p.evaluate(() => view.name === "game" && view.gid === "natx"), "appen: kald oppstart midt i runden går rett til runden");
  ok(await p.evaluate(() => __sb[0] === "LIGHT"), "statuslinja har mørk tekst på kremsidene");
  await p.click('[data-go="board"], [data-tab="board"]').catch(() => {}); await wait(300);
  await p.evaluate(() => { __h.length = 0; buzz(); buzz(30); buzz(80); buzz([20, 40, 20]); });
  const h = await p.evaluate(() => __h);
  ok(h.join() === "impact:LIGHT,impact:MEDIUM,impact:HEAVY,note:SUCCESS", `buzz() blir ekte haptikk (${h.join(", ")})`);
  await p.evaluate(() => countdown()); await wait(300);
  ok(await p.evaluate(() => __sb.at(-1) === "DARK"), "statuslinja får lys tekst over nedtellingen");
  await p.evaluate(() => document.querySelector(".countdown")?.remove()); await wait(300);
  ok(await p.evaluate(() => __sb.at(-1) === "LIGHT"), "og mørk tekst igjen etterpå");
  // Going home by hand stays home: the jump only happens once per cold start.
  await p.evaluate(() => go({ name: "home" })); await wait(1500);
  ok(await p.evaluate(() => view.name === "home"), "trykker du deg hjem, blir du der");
  await ctx.close();
  // A plugin that throws must not break anything.
  ctx = await mk(true); await ctx.addInitScript(() => { window.Capacitor.Plugins.Haptics.impact = () => Promise.reject(new Error("x")); });
  p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(2000);
  await p.evaluate(() => buzz()); await wait(200); ok(!errs.length, "en plugin som feiler gir ingen feil i appen");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
