// «Vårt lag» mid-round for a team without a photo: a calm reminder with the others' progress, a button that is easy to hit
// and not mixed up with the bar camera, and after the photo a short thank-you that folds away for good.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const ph = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team2.jpg").toString("base64");
  await put("games/vlagxx", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 1, holeAt: Date.now() - 300e3 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2, ready: true, hole: 1 }, t3: { name: "Hole in Wine", emoji: "🐝", joinedAt: 3, ready: true, hole: 1 } },
    players: { p1: { name: "Jens", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 3 }, joinedAt: 2 }, p3: { name: "Mia", tid: "t3", scores: { 0: 3 }, joinedAt: 3 } },
    photos: { t2: { img: ph } } });
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"vldev"'); localStorage.setItem("pubgolf.team.vlagxx", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-vlagxx"); await wait(1500);
  const card = await p.locator(".picremind").innerText().catch(() => "");
  check(/Ingen lagbilde ennå/.test(card) && /1 av 2 andre lag har tatt sitt/.test(card) && /−2/.test(card), "påminnelsen er rolig og sier hvor de andre står: «" + card.replace(/\s+/g, " ").trim() + "»");
  const btn = await p.locator("#picnow").boundingBox(), lbl = (await p.locator("#picnow").innerText()).trim(), cam = (await p.locator("#holecam").innerText().catch(() => "")).trim();
  check(btn && btn.height >= 40 && btn.width >= 88, `knappen er lett å treffe (${btn && Math.round(btn.width)}×${btn && Math.round(btn.height)})`);
  check(lbl === "Ta lagbilde" && lbl !== cam.replace(/^📸\s*/, ""), `knappen heter noe annet enn kameraet på baren («${lbl}» / «${cam}»)`);
  const over = await p.evaluate(() => { const c = document.querySelector(".picremind").getBoundingClientRect(); return [...document.querySelectorAll(".picremind *")].some(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > c.right + 1 || r.left < c.left - 1); }); });
  check(!over, "ingenting stikker ut av kortet");
  // Take the photo.
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#picnow")]); await fc.setFiles(__dirname + "/team1.jpg");
  await p.waitForSelector("#picuse", { timeout: 8000 }); await p.click("#picuse"); await wait(700);
  check(await p.locator(".picremind.picdone img").count() === 1, "takken med bildet kommer inn i kortet");
  check(!(await p.$("#picnow")), "påminnelsen er borte med en gang");
  await wait(3400);
  check(!(await p.$(".picremind")), "takken folder seg bort etter noen sekunder");
  await p.reload(); await wait(1500);
  check(!(await p.$(".picremind")), "og kommer ikke tilbake etter omstart");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
