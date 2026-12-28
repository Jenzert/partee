// v625: a whole night on bad signal. A write the network swallows without an answer must give up, show «Uten nett»
// and go out again later; a stream that looks open but has gone quiet (phone locked, wifi to 4G) must be replaced,
// both when the app comes back to the front and, at the latest, a little over a minute later while it is open.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [{ name: "A", drink: "Pils", par: 3 }, { name: "B", drink: "Shot", par: 1 }, { name: "C", drink: "Vin", par: 2 }, { name: "D", drink: "Pils", par: 3 }];
  await put("games/sovx", { meta: { name: "Sov", holes, createdAt: Date.now(), mode: "teams", status: "live", startedAt: Date.now() - 6e5, host: "other", awards: [] },
    teams: { t1: { name: "Ølbirdiene", emoji: "🐸", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🦊", hole: 0, joinedAt: 2, ready: true } },
    players: { p1: { name: "Ola", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t2", joinedAt: 2 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { for (const [k, v] of Object.entries({ "pubgolf.dev": '"devA"', "pubgolf.tip": "true", "pubgolf.age18": "true", "pubgolf.team.sovx": '"t1"' })) localStorage.setItem(k, v); });
  const A = await ctx.newPage(); A.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await A.goto(SITE + "#g-sovx"); await wait(1800);
  const g = A.locator("#teego"); if (await g.count()) { await g.click(); await wait(400); }
  const dump = async () => (await (await fetch(`${DB}/__dump`)).json())?.games?.sovx;
  const t2hole = () => A.evaluate(() => data.G?.teams.find(t => t.id === "t2")?.hole);

  // 1. A write into a black hole
  await fetch(`${DB}/__hang?on=1`);
  await A.locator("[data-rs=p1][data-d='1']").click();
  await wait(16000);
  check(await A.evaluate(() => document.body.classList.contains("netoff")), "en skriving som aldri får svar gir opp og viser «Uten nett»");
  await fetch(`${DB}/__hang?on=0`);
  let got = null; for (let k = 0; k < 45 && !got; k++) { await wait(1000); got = (await dump())?.players?.p1?.scores; }
  check(got && +got[0] === 3, "slurkene kommer fram når nettet svarer igjen: " + JSON.stringify(got));
  await wait(2000);
  check(!(await A.evaluate(() => document.body.classList.contains("netoff"))), "«Uten nett» forsvinner igjen");

  // 2. Locked phone: the stream goes quiet, the app comes back
  await fetch(`${DB}/__mute`); await put("games/sovx/teams/t2/hole", 2);
  await wait(3000);
  check(await t2hole() === 0, "(forutsetning) den stumme strømmen viser ikke endringen");
  await A.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await wait(42000);
  await A.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
  await wait(3000);
  check(await t2hole() === 2, "låst telefon: når appen kommer fram igjen, ser den at Gløgg er på hull 3 (" + await t2hole() + ")");

  // 3. Quiet stream while the app stays open
  await fetch(`${DB}/__mute`); await put("games/sovx/teams/t2/hole", 3);
  let seen = false; const t0 = Date.now();
  while (!seen && Date.now() - t0 < 100000) { await wait(2000); seen = await t2hole() === 3; }
  check(seen, `åpen app med stum strøm henter runden på nytt (${Math.round((Date.now() - t0) / 1000)} s)`);

  // 4. Offline for a while: the teammate's phone gives Ola a penalty meanwhile. When this phone gets through, it must
  // not wipe that with its own older copy of Ola.
  await ctx.setOffline(true); await wait(500);
  await A.locator("[data-rs=p1][data-d='1']").click(); await wait(2500);
  await put("games/sovx/players/p1/pen/0", 1);
  await ctx.setOffline(false);
  let p1 = null; for (let k = 0; k < 40; k++) { await wait(1000); p1 = (await dump())?.players?.p1; if (+p1?.scores?.[0] === 4) break; }
  check(+p1?.scores?.[0] === 4 && +p1?.pen?.[0] === 1, "etter en stund uten nett beholdes straffen lagkameraten ga: " + JSON.stringify({ s: p1?.scores, pen: p1?.pen }));
  await b.close(); process.exit(fails ? 1 : 0);
})();
