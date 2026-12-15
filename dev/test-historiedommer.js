// v604: the ceremony's last screen offers «Se kveldens historie», and the story works for a one-referee round too.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 3 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/hdom", { meta: { name: "Julebord", host: "me", mode: "ref", status: "done", current: 2, startedAt: Date.now() - 3 * 3600e3, endedAt: Date.now() - 20e3, holes, awards: [] },
    players: { p1: { name: "Jens", team: "Rød", scores: sc([3, 2, 3]), joinedAt: 1 }, p2: { name: "Kari", team: "Rød", scores: sc([2, 3, 4]), joinedAt: 2 }, p3: { name: "Ola", team: "Blå", scores: sc([4, 3, 3]), joinedAt: 3 }, p4: { name: "Siri", team: "Blå", scores: sc([1, 3, 3]), joinedAt: 4 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-hdom"); await wait(2000);
  check(await p.locator(".ceremony").count() === 1, "seremonien starter");
  for (let k = 0; k < 6 && !(await p.locator("#cerstory").count()); k++) { await p.locator(".ceremony").click({ position: { x: 20, y: 20 } }); await wait(900); }
  check(await p.locator("#cerstory").count() === 1, "seremoniens siste skjerm har «Se kveldens historie»");
  const r = await p.evaluate(() => { const b = document.querySelector("#cerstory").getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; });
  check(r, "knappen er synlig på skjermen");
  if (SHOT) await p.screenshot({ path: SHOT + "/cerstory.png" });
  await p.click("#cerstory"); await wait(1200);
  check(await p.locator(".ceremony").count() === 0 && await p.locator(".story").count() === 1, "knappen lukker seremonien og åpner historien");
  const kinds = await p.$$eval(".stslide", s => s.map(x => x.className.match(/st-(\w+)/)[1]));
  check(kinds[0] === "cover" && kinds.includes("route") && kinds.includes("shot") && kinds[kinds.length - 1] === "win", "dommerrunden får forside, rute, kveldens slag og vinner: " + kinds);
  const n = kinds.length; for (let k = 0; k < n - 1; k++) { await p.click(".stnext", { position: { x: 100, y: 200 } }); await wait(250); }
  await wait(500);
  check(/Rød|Blå/.test(await p.locator(".stslide.on .stwin").textContent()), "vinnerkortet viser laget som vant: " + (await p.locator(".stslide.on .stwin").textContent()));
  if (SHOT) await p.screenshot({ path: SHOT + "/historiedommer.png" });
  await b.close(); process.exit(fails ? 1 : 0);
})();
