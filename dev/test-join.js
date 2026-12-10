// «Bli med» from the front page with codes as people type them (v450): case, spaces, dashes, pasted links, typos, a finished round.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
(async () => {
  const b = await chromium.launch();
  await fetch(`${DB}/games/ferdx.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Ferdig kveld", createdAt: Date.now(), holes: [{ name: "Tilt", drink: "Pils", par: 3 }], mode: "teams", status: "done", current: 0, host: "someone", awards: [] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, done: true, hole: 1 } }, players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 1 } } }) });
  const join = async (typed, paste) => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => localStorage.setItem("pubgolf.tip", "true"));
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/"); await p.waitForTimeout(900);
    if (paste) await p.evaluate(t => { const i = document.getElementById("in-code"), dt = new DataTransfer(); dt.setData("text", t); i.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, typed);
    else { await p.fill("#in-code", typed); await p.click('#join button[type="submit"]'); }
    await p.waitForTimeout(1300);
    const r = { hash: await p.evaluate(() => location.hash), text: (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " "), toast: await p.evaluate(() => document.getElementById("toast")?.hidden ? "" : document.getElementById("toast")?.innerText || ""), errs };
    await ctx.close(); return r;
  };
  let r = await join(" live xx ");
  check(r.hash === "#g-livexx" && /Bogeybanden/.test(r.text), "små bokstaver og mellomrom: « live xx » finner runden");
  r = await join("LIVE-XX");
  check(r.hash === "#g-livexx", "bindestrek: «LIVE-XX» finner runden");
  r = await join("Bli med på pubgolf! https://partee.no/#g-livexx", true);
  check(r.hash === "#g-livexx", "limt inn melding med lenke går rett inn");
  r = await join("Koden: LIVXX", true);
  check(/Ingen runde med koden LIVXX/.test(r.text) && /Prøv igjen/.test(r.text), "feil kode: sier hvilken kode og lar deg prøve igjen");
  r = await join("liv");
  check(/Mangler 2 bokstaver/.test(r.toast) && !r.hash, "for kort kode: sier hvor mange som mangler og blir stående");
  r = await join("ferdx");
  check(/Ferdig kveld/.test(r.text) && /vant|Pallen|FERDIG/i.test(r.text), "ferdig runde: viser resultatet");
  check(!r.errs.length, "ingen feil på siden");
  await b.close();
})();
