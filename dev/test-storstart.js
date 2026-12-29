// v636: a big night (many teams, many photos) comes down as one event of several megabytes. On a slow pub connection the
// first download can take minutes; the watchdog from v625 must not restart it (that would start over forever),
// but a stream that delivered and then went quiet is still replaced after 70 s, and one that never delivers after 5 minutes.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
  await ctx.addInitScript(() => {
    localStorage.setItem("pubgolf.tip", "true"); window.__es = [];
    // A stream that connects and then stays busy: no event until the test says so.
    window.EventSource = class { constructor(u) { this.url = u; this.readyState = 1; this.l = {}; window.__es.push(this); setTimeout(() => this.onopen?.(), 0); }
      addEventListener(n, f) { (this.l[n] ||= []).push(f); } close() { this.readyState = 2; }
      send(data) { (this.l.put || []).forEach(f => f({ data: JSON.stringify({ path: "/", data }) })); } };
  });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.clock.install();
  await p.goto("http://localhost:8080/#g-tregxx"); await p.clock.runFor(2000);
  const n0 = await p.evaluate(() => __es.filter(e => /tregxx/.test(e.url)).length);
  await p.clock.runFor(150000);
  const n1 = await p.evaluate(() => __es.filter(e => /tregxx/.test(e.url)).length);
  check(n0 === 1 && n1 === 1, `en stor første nedlasting får holde på i over to minutter uten å startes på nytt (${n0} → ${n1})`);
  await p.clock.runFor(170000);
  const n2 = await p.evaluate(() => __es.filter(e => /tregxx/.test(e.url)).length);
  check(n2 === 2, `en strøm som aldri leverer noe, byttes etter fem minutter (${n2})`);
  // The new stream delivers the round, then goes quiet: replaced after about 70 s, as in v625.
  await p.evaluate(() => __es.filter(e => /tregxx/.test(e.url)).pop().send({ meta: { name: "Treg kveld", holes: [{ name: "A", drink: "Pils", par: 3 }], mode: "teams", status: "live", createdAt: Date.now() } }));
  await p.clock.runFor(2000);
  check(await p.evaluate(() => /Treg kveld/.test(document.body.innerText)), "runden vises når nedlastingen er ferdig");
  await p.clock.runFor(85000);
  const n3 = await p.evaluate(() => __es.filter(e => /tregxx/.test(e.url)).length);
  check(n3 === 3, `en strøm som har levert og så blir stum, byttes fortsatt etter litt over ett minutt (${n3})`);
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
