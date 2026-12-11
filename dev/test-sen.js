// A late guest opens the link from the group chat while the round is on (dark mode, 360 px): what is this, how do I get in, what next.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, colorScheme: "dark" });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-livexx"); await wait(1800);
  // 1. Above the fold: that the round is on, how many teams are out, and the two ways in.
  const top = await p.evaluate(() => [...document.querySelectorAll("#app .label, #app h2, #app p, #app button")].filter(e => e.getBoundingClientRect().bottom < innerHeight - 90 && e.getBoundingClientRect().top >= 0).map(e => e.textContent.trim()).join(" "));
  check(/Runden er i gang/.test(top), "øverst står det at runden er i gang");
  check(/3 lag er ute nå/.test(top), "og hvor mange lag som er ute");
  check(/Er laget ditt allerede ute\?/.test(top), "første valg: laget mitt er allerede ute");
  check(/Nytt lag\? Fyll inn under, så starter dere på hull 1/.test(top), "andre valg: nytt lag, og hvor man starter");
  check(await p.locator("#in-teamname, input[placeholder^='Lagnavn']").first().isVisible(), "lagnavnfeltet er synlig uten å rulle");
  // 2. «Velg det» takes you to the teams, and «Det er oss» puts you on one.
  await p.click("#toclaim"); await wait(1200);
  const claim = p.locator("text=Det er oss").first();
  const bb = await claim.boundingBox();
  check(bb && bb.y > 0 && bb.y + bb.height < 740, "«Velg det» ruller ned til lagene");
  await claim.click(); await wait(1800);
  const after = await p.evaluate(() => ({ team: localStorage.getItem("pubgolf.team.livexx"), tabs: !!document.querySelector("[data-tab]"), txt: document.querySelector("#app").innerText.slice(0, 400) }));
  check(after.team === '"t1"', "«Det er oss» gjør mobilen til en del av laget");
  check(after.tabs && !/Runden er i gang\b.*Velg det/.test(after.txt), "etterpå er man i spillet, ikke på invitasjonen");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
