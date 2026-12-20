// v618: test before the stag/hen-night pack is built. Step 3 of the set-up shows a «Kommer snart» card;
// the database counts once per phone who saw it and who tapped it.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
const get = async p => (await fetch(`${DB}/${p}.json`)).json();
(async () => {
  await fetch(`${DB}/interest.json`, { method: "DELETE" }).catch(() => {});
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  const toStep3 = async () => { await p.goto("http://localhost:8080/"); await wait(1200); await p.click("#new"); await wait(600); await p.click("#manual"); await wait(400);
    for (const n of ["Bar A", "Bar B"]) { await p.fill("#in-newhole", n); await p.press("#in-newhole", "Enter"); await wait(200); }
    await p.click("#tonext"); await wait(700); };
  await toStep3();
  const card = () => p.evaluate(() => { const c = document.getElementById("soon"); if (!c) return null; const r = c.getBoundingClientRect(); return { txt: c.textContent.replace(/\s+/g, " ").trim(), pressed: c.getAttribute("aria-pressed"), h: r.height, w: r.width, over: c.scrollWidth > c.clientWidth + 1 }; });
  let c = await card();
  check(c && /Utdrikningslag/.test(c.txt) && /Kommer snart/.test(c.txt) && c.pressed === "false" && c.h >= 44 && !c.over, `steg 3 viser kortet («${c?.txt}»)`);
  await wait(500);
  let seen = await get("interest/utdrikning/seen"), want = await get("interest/utdrikning/want");
  check(seen && Object.keys(seen).length === 1 && !want, "visningen telles én gang, ingen trykk ennå");
  await p.locator("#soon").scrollIntoViewIfNeeded(); await p.screenshot({ path: "/tmp/soon-before.png" });
  await p.click("#soon"); await wait(600);
  c = await card();
  check(c.pressed === "true" && /Takk/.test(c.txt), `trykk takker («${c.txt}»)`);
  await p.screenshot({ path: "/tmp/soon-after.png" });
  await p.click("#soon"); await wait(400);
  want = await get("interest/utdrikning/want");
  check(want && Object.keys(want).length === 1 && typeof Object.values(want)[0].at === "number", "trykket telles én gang");
  await toStep3(); await wait(500);
  c = await card(); seen = await get("interest/utdrikning/seen");
  check(c.pressed === "true" && Object.keys(seen).length === 1, "neste runde: fortsatt takk, ingen ny visning");
  check(errs.length === 0, "ingen feil i konsollen " + errs.join(" | "));
  await b.close();
})();
