// v618 with v627 and v629: a theme-pack round all the way to the prize-giving, and its route link on a phone that owns no pack.
// The pack awards («Beste tale til Kari») wait for the votes like the ordinary ones; the link copies bars, drinks and pars, never the pack.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const now = Date.now();
  const holes = [["Tilt", 3, "Kari frir til en fremmed, på kne, med en serviettring. Bildet teller."], ["Boca", 2, "Laget går bak Kari som brudefølge og nynner bryllupsmarsjen."], ["Kniven", 3, "Få bartenderen til å gi Kari et ekteskapsråd. Laget skriver det ned."]]
    .map(([name, par, text], i) => ({ name, par, drink: "Pils", challenge: { type: i % 2 ? "vei" : "bar", text } }));
  const awards = [["Beste lagnavn", 2], ["Beste lagbilde", 2], ["Beste antrekk", 1], ["Beste tale til Kari", 2]].map(([title, bonus]) => ({ title, bonus, winner: "" }));
  await fetch(`${DB}/games/pakk1.json`, { method: "PUT", body: JSON.stringify({
    meta: { name: "Utdrikningslaget til Kari", pack: "utdrikning", packWho: "Kari", createdAt: now - 3 * 3600e3, holes, mode: "teams", status: "live", startedAt: now - 2.5 * 3600e3, host: "hostdev", awards },
    teams: { t1: { name: "Brudefølget", emoji: "🐸", joinedAt: 1, ready: true, hole: 2, dev: "hostdev" }, t2: { name: "Forloverne", emoji: "🦊", joinedAt: 2, ready: true, hole: 2, dev: "frienddev", done: true } },
    players: { p0: { name: "Jens", tid: "t1", team: "Brudefølget", scores: { 0: 3, 1: 3, 2: 3 }, joinedAt: 0 }, p1: { name: "Kari", tid: "t2", team: "Forloverne", scores: { 0: 2, 1: 2, 2: 3 }, joinedAt: 1 } } }) });
  const b = await chromium.launch(), errs = [];
  const mk = async (dev, tid, packs) => { const ctx = await b.newContext({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([dev, tid, packs]) => { localStorage.setItem("pubgolf.dev", JSON.stringify(dev)); if (tid) localStorage.setItem("pubgolf.team.pakk1", JSON.stringify(tid)); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); if (packs) localStorage.setItem("pubgolf.packs", JSON.stringify(packs)); }, [dev, tid, packs]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); return p; };
  const cer = p => p.evaluate(() => document.querySelector(".ceremony")?.innerText.replace(/\s+/g, " ") || ""), gate = p => p.evaluate(() => document.querySelector(".votegate")?.innerText.replace(/\s+/g, " ") || "");
  const h = await mk("hostdev", "t1", ["utdrikning"]), f = await mk("frienddev", "t2", null);
  await h.goto(SITE + "#g-pakk1"); await f.goto(SITE + "#g-pakk1"); await wait(2200);
  await h.locator("#finish").click({ force: true }); await wait(4500);
  check(!(await cer(h)) && /Stem først/.test(await gate(h)), "pakkerunden er ferdig, og premieutdelingen venter på stemmene");
  const titles = await f.evaluate(() => document.getElementById("app").innerHTML);
  check(/Beste tale til Kari/.test(titles), "kåringen «Beste tale til Kari» står blant kåringene laget stemmer på");
  // both teams vote on the three awards that need a vote (no team photos, so the photo award waits for nobody)
  for (const [p, other] of [[f, "t1"], [h, "t2"]]) for (const i of [0, 2, 3]) { const v = p.locator(`[data-vote="${i}"][data-t="${other}"]`); if (await v.count()) { await v.first().click(); await wait(900); } }
  await wait(3000);
  const c = await cer(f);
  check(!!c && !!(await cer(h)), "siste stemme: premieutdelingen starter av seg selv på begge mobilene");
  const won = await (await fetch(`${DB}/games/pakk1/votes.json`)).json();
  check(won && Object.keys(won).length === 2, "begge lagene har stemt, også på «Beste tale til Kari»");
  // the route link, opened on a phone that owns no pack
  const q = await mk("other", null, null);
  await q.goto(SITE + "#rute-pakk1"); await wait(2200);
  const d = await q.evaluate(() => draft && { pack: draft.pack || null, who: draft.who || "", PACK, ch: draft.holes.map(h => h.challenge?.text || "") });
  check(d && !d.pack && !d.PACK && !d.who, "lenken tar ikke med pakken eller navnet");
  check(d && d.ch.every(t => !/Kari|\{N\}/.test(t)) && d.ch.every(t => !holes.some(h => h.challenge.text === t)), "utfordringene er trukket på nytt fra de vanlige, uten Kari");
  await q.click("#tonext"); await wait(700);
  const s = await q.evaluate(() => ({ on: [...document.querySelectorAll("[data-pack]")].filter(b => b.getAttribute("aria-pressed") === "true").length, n: document.querySelectorAll("[data-pack]").length, aw: [...document.querySelectorAll(".awp")].map(a => a.textContent).join(" | ") }));
  check(s.n === 5 && s.on === 0 && !/Kari/.test(s.aw), "i steg 3 er ingen pakke valgt, og kåringene er de vanlige");
  await q.click('[data-pack="utdrikning"]'); await wait(500);
  check(!(await q.evaluate(() => draft.pack)), "uten kjøp blir pakken ikke valgt på nettsiden");
  check(!errs.length, "ingen feil på siden" + (errs.length ? ": " + errs[0] : ""));
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
