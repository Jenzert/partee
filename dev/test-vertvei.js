// v632: the host's way from «Start en ny runde» to the lobby has drawn line icons, not emoji, chosen cards lie flat
// with one frame, and step 3 has no numbered 1-2-3 box.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const EMO = /\p{Extended_Pictographic}/u;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto("http://localhost:8080/"); await wait(1000); await p.click("#new"); await wait(700);
  const ui = sel => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/[↗↑↓→]/g, "")).join(" "), sel);
  check(!EMO.test(await ui(".price .emo, .uteopt .ueemo")), "prisvalget og uteservering har strekikoner");
  const tilt = () => p.evaluate(() => [...document.querySelectorAll('[aria-pressed="true"].price, [aria-pressed="true"].modecard')].map(e => getComputedStyle(e).transform).filter(t => t !== "none" && !/^matrix\(1, 0, 0, 1,/.test(t)));
  check((await tilt()).length === 0, "det valgte priskortet står rett");
  await p.evaluate(() => { draft.step = 2; draft.holes = withChallenges([1, 2, 3].map(i => ({ name: "Bar " + i, drink: "Pils", par: 3, lat: 59.92 + i / 1e3, lon: 10.76 }))); go({ name: "create" }); }); await wait(800);
  check(!EMO.test(await ui("[data-reroll], [data-own], #app a.btn")), "«Ny», «Egen» og kartknappen har strekikoner");
  await p.evaluate(() => { draft.step = 3; go({ name: "create" }); }); await wait(800);
  check(!EMO.test(await ui(".modecard .memo")), "«Hvem fører?» har strekikoner");
  check((await tilt()).length === 0, "det valgte kortet står rett");
  const ring = await p.evaluate(() => getComputedStyle(document.querySelector('.modecard[aria-pressed="true"]')).boxShadow);
  check(!/inset/.test(ring), "det valgte kortet har én ramme: " + ring);
  check(await p.locator(".hstep").count() === 0, "ingen nummererte 1-2-3-trinn");
  const rec = await p.evaluate(() => { const e = document.querySelector(".modecard .rec"); const s = getComputedStyle(e); return s.transform + " " + s.textTransform; });
  check(/^none none$/.test(rec), "«Anbefalt» står rett og i vanlig skrift: " + rec);
  // v633: in the round, the cards have one frame and the walk card and photo nudge draw their icons
  // The walk card only shows before anyone is scored on the hole, and earlier tests score livexx: seed it fresh first (widths.js with no widths only seeds).
  require("child_process").execSync("node " + __dirname + "/widths.js", { stdio: "ignore" });
  const c2 = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 667 }, isMobile: true, hasTouch: true });
  await c2.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
  await c2.addInitScript(() => { for (const [k, v] of Object.entries({ "pubgolf.tip": "true", "pubgolf.age18": "true", "pubgolf.dev": '"pdev9"', "pubgolf.team.livexx": '"t2"', "pubgolf.cer.livexx": "true" })) localStorage.setItem(k, v); });
  const q = await c2.newPage(); q.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await q.goto("http://localhost:8080/#g-livexx"); await wait(2000);
  const frames = await q.evaluate(() => [...document.querySelectorAll("#app *, #ctabar *, #tabs, #tabs *")].filter(e => { const s = getComputedStyle(e); const b = getComputedStyle(e, "::before"); return (/inset.*inset/.test(s.boxShadow)) || (b.content !== "none" && b.display !== "none" && parseFloat(b.borderTopWidth) > 0 && parseFloat(b.top) > 2 && parseFloat(b.left) > 2); }).map(e => e.className).slice(0, 5));
  check(frames.length === 0, "ingen dobbel ramme i runden: " + frames.join(", "));
  check(!EMO.test(await q.evaluate(() => [...document.querySelectorAll(".walkcard .wk, .picremind .prico")].map(e => e.textContent).join(""))) && await q.locator(".walkcard .wk svg").count() === 1, "gåkortet og lagbildet har strekikoner");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
