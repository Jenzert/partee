// v627: when the last team is in, the prize-giving waits for the award votes, so the winner it names is the one that stands.
// The board says who still has to vote; the ceremony starts by itself on every phone with the last vote, or when a phone asks for it.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => { console.log((ok ? "✓ " : "✗ ") + t); }, wait = ms => new Promise(r => setTimeout(r, ms));
const seed = async (gid, endedAgo) => { const holes = [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].map(([name, par]) => ({ name, par, drink: "Pils" })), now = Date.now();
  await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: "null" });
  await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({
    meta: { name: "Fredagsgolf", createdAt: now - 3 * 3600e3, holes, mode: "teams", status: endedAgo == null ? "live" : "done", ...(endedAgo != null ? { endedAt: now - endedAgo } : {}), startedAt: now - 2.5 * 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }, { title: "Beste lagnavn", bonus: 2, winner: "" }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 2, dev: "hostdev", done: endedAgo != null }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2, ready: true, hole: 2, dev: "frienddev", done: endedAgo != null } },
    players: { p0: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3, 2: 3 }, joinedAt: 0 }, p1: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: { 0: 4, 1: 2, 2: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", team: "Skumtoppene", scores: { 0: 2, 1: 2, 2: 3 }, joinedAt: 1 }, p3: { name: "Per", tid: "t2", team: "Skumtoppene", scores: { 0: 3, 1: 3, 2: 3 }, joinedAt: 2 } } }) }); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async (gid, dev, tid) => { const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 760 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, dev, tid]) => { localStorage.setItem("pubgolf.dev", JSON.stringify(dev)); localStorage.setItem("pubgolf.team." + g, JSON.stringify(tid)); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); }, [gid, dev, tid]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); return p; };
  const cer = p => p.evaluate(() => !!document.querySelector(".ceremony")), gate = p => p.evaluate(() => document.querySelector(".votegate")?.innerText.replace(/\s+/g, " ") || "");
  // 1) the whole thing, live: both teams play the last hole
  await seed("stfor1");
  const h = await mk("stfor1", "hostdev", "t1"), f = await mk("stfor1", "frienddev", "t2"); await wait(2000);
  await fetch(`${DB}/games/stfor1/teams/t2.json`, { method: "PATCH", body: JSON.stringify({ done: true }) }); await wait(1200);
  await h.locator("#finish").click({ force: true }); await wait(4500);
  const st = await (await fetch(`${DB}/games/stfor1/meta/status.json`)).json();
  check(st === "done", "siste lag i mål: runden er ferdig");
  check(!(await cer(h)) && !(await cer(f)), "men premieutdelingen starter ikke før stemmene er inne");
  let gh = await gate(h), gf = await gate(f);
  check(/Stem først/.test(gh) && /Mangler Dere 🦊 Skumtoppene/.test(gh) && /Del ut premiene nå/.test(gh), `verten ser hvem som mangler og kan dele ut nå («${gh.slice(0, 90)}»)`);
  check(/Vis vinneren nå/.test(gf) && /Senest om 15 min/.test(gf), "laget kan se vinneren selv, og ser når det skjer uansett");
  check(!(await h.evaluate(() => document.querySelector("#app section.winner, #rematch, #replaycer"))), "ingen vinner, revansj eller premieutdeling på tavla mens stemmene kommer");
  await f.click("#vgvote"); await wait(900);
  check(await f.evaluate(() => { const r = document.getElementById("awardsec").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }), "«Stem nå» tar laget til kåringene");
  await f.locator('[data-vote="1"][data-t="t1"]').click(); await wait(2500);
  gf = await gate(f);
  check(!(await cer(f)) && /Dere har stemt/.test(gf) && /Mangler 🐸 Bogeybanden/.test(gf) && !/vgvote/.test(await f.evaluate(() => document.querySelector(".votegate").innerHTML)), "etter egen stemme: venter på det andre laget, uten stemmeknapp");
  await h.click("#vgvote"); await wait(700); await h.locator('[data-vote="1"][data-t="t2"]').click(); await wait(3000);
  check(await cer(h) && await cer(f), "siste stemme: premieutdelingen starter av seg selv på begge mobilene");
  // 2) «Vis vinneren nå» on one phone
  await seed("stfor2", 60000);
  const g = await mk("stfor2", "frienddev", "t2"); await wait(2200);
  check(!(await cer(g)) && /Stem først/.test(await gate(g)), "åpner en nettopp ferdig runde: venter på stemmer");
  await g.click("#vgnow"); await wait(1500);
  check(await cer(g), "«Vis vinneren nå» starter premieutdelingen på denne mobilen");
  // 3) more than 15 minutes later, or the morning after: no waiting
  await seed("stfor3", 16 * 60000);
  const m = await mk("stfor3", "frienddev", "t2"); await wait(2200);
  check(await cer(m) && !(await gate(m)), "over 15 min etter slutt: premieutdelingen kommer rett på");
  check(!errs.length, "ingen feil på siden" + (errs.length ? ": " + errs[0] : ""));
  await b.close();
})();
