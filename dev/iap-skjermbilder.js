// Lager skjermbildene til App Store-vurderingen av de fire kjøpene (app/review/iap-*.png). Krever dev/up.sh.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => {
    localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true");
    localStorage.setItem("pubgolf.packs", JSON.stringify(["utdrikning", "bursdag", "guttatur", "fadder", "noshame"]));
    window.Capacitor = { isNativePlatform: () => true, Plugins: { ParteeStore: {
      products: async ({ ids }) => ({ products: [] }), owned: async () => ({ ids: ["utdrikning", "bursdag", "guttatur", "fadder", "noshame"].map(k => "no.partee.app.pakke." + k) }),
      buy: async () => ({ ok: true }), restore: async () => ({ ids: [] }) } } };
  });
  const p = await ctx.newPage();
  const shots = [["bursdag", "Ola"], ["guttatur", ""], ["fadder", ""], ["noshame", ""], ["utdrikning", "Kari"]];
  for (const [k, who] of shots) {
    await p.goto("http://localhost:8080/"); await wait(1200); await p.click("#new"); await wait(500); await p.click("#manual"); await wait(300);
    for (const n of ["Lille Bar", "Pub Hjørnet", "Kafé Kroken", "Ølhallen", "Torget", "Bryggen"]) { await p.fill("#in-newhole", n); await p.press("#in-newhole", "Enter"); await wait(120); }
    await p.click("#tonext"); await wait(600);
    await p.click(`[data-pack="${k}"]`); await wait(500);
    if (who) { await p.fill("#in-who", who); await p.locator("#in-who").blur(); await wait(400); }
    await p.evaluate(() => { document.getElementById("toast").hidden = true; document.getElementById("confetti").hidden = true; });
    await p.evaluate(k => { const el = document.querySelector(`[data-pack="${k}"]`); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 110); }, k);
    await wait(400);
    await p.screenshot({ path: `app/review/iap-${k}.png` });
  }
  await b.close();
})();
