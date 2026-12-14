// v584: places with outdoor seating are easy to spot. A «Gjerne med uteservering» toggle when the route is planned, a ☀️ chip on bars
// from OpenStreetMap (outdoor_seating=yes or a beer garden) and from Claude, a checkbox per bar, a line on the route, the chip on the hole and ☀️ on the map.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async rm => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.route("https://nominatim.openstreetmap.org/**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify([{ lat: "59.9200", lon: "10.7600" }]) }));
    await ctx.route("https://overpass-api.de/**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ elements: [
      { lat: 59.9201, lon: 10.7601, tags: { amenity: "pub", name: "Nærmest Pub" } },
      { lat: 59.9203, lon: 10.7603, tags: { amenity: "pub", name: "Terrassen", outdoor_seating: "yes" } },
      { lat: 59.9205, lon: 10.7605, tags: { amenity: "bar", name: "Kjelleren" } },
      { lat: 59.9207, lon: 10.7607, tags: { amenity: "biergarten", name: "Ølhagen" } },
      { lat: 59.9230, lon: 10.7640, tags: { amenity: "pub", name: "Langt Unna" } }] }) }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); return { ctx, p };
  };
  for (const rm of ["no-preference", "reduce"]) {
    const t = rm === "reduce" ? "rolig" : "bevegelse";
    const { ctx, p } = await mk(rm);
    await p.goto("http://localhost:8080/"); await wait(1200); await p.click("#new"); await wait(800);
    const opt = () => p.evaluate(() => { const o = document.getElementById("uteopt"); return { pressed: o.getAttribute("aria-pressed"), txt: o.textContent.replace(/\s+/g, " ").trim(), h: o.getBoundingClientRect().height, anim: getComputedStyle(o.querySelector(".ueemo")).animationName }; });
    let o = await opt();
    check(o.pressed === "false" && /Gjerne med uteservering/.test(o.txt) && o.h >= 44, `${t}: steg 1 har «Gjerne med uteservering», av som standard`);
    await p.click("#uteopt"); await wait(300); o = await opt();
    check(o.pressed === "true" && /utepils/.test(o.txt) && (rm === "reduce" ? o.anim === "none" : o.anim === "uepop"), `${t}: trykk slår det på («${o.txt}», ${o.anim})`);
    await p.fill("#in-area", "Grünerløkka"); await p.evaluate(() => { draft.count = 3; }); await p.click("#suggest"); await wait(1800);
    const names = await p.evaluate(() => draft.holes.map(h => h.name + (h.ute ? "☀" : "")));
    check(names.length === 3 && names.includes("Terrassen☀") && names.includes("Ølhagen☀") && !names.includes("Kjelleren"), `${t}: med uteservering valgt kommer terrassen og ølhagen med foran nærmere barer (${names.join(", ")})`);
    const v2 = await p.evaluate(() => ({ chips: document.querySelectorAll(".note.hole .utechip").length, line: document.querySelector(".uteline")?.textContent.replace(/\s+/g, " ").trim() || "" }));
    check(v2.chips === 2 && v2.line === "☀️ 2 av 3 barer har uteservering. Godt for en utepils.", `${t}: ruta viser ☀️-merket på to barer og en linje («${v2.line}»)`);
    // the host can mark a bar by hand
    const i = await p.evaluate(() => draft.holes.findIndex(h => !h.ute));
    await p.locator(".note.hole").nth(i).locator("[data-edit]").click(); await wait(400);
    await p.locator(`#in-d-ute-${i}`).check(); await wait(400);
    const v3 = await p.evaluate(() => ({ chips: document.querySelectorAll(".note.hole .utechip").length, line: document.querySelector(".uteline")?.textContent || "", all: draft.holes.every(h => h.ute) }));
    check(v3.chips === 3 && v3.all && /Alle 3 barene har uteservering/.test(v3.line), `${t}: avkrysning på en bar gir den merket («${v3.line.trim()}»)`);
    await p.locator(`#in-d-ute-${i}`).uncheck(); await wait(400);
    check(await p.evaluate(i => !("ute" in draft.holes[i]), i), `${t}: krysser du av igjen, forsvinner merket`);
    await ctx.close();
  }
  // Without the toggle, distance alone decides as before.
  { const { ctx, p } = await mk("reduce");
    await p.goto("http://localhost:8080/"); await wait(1200); await p.click("#new"); await wait(800);
    await p.fill("#in-area", "Grünerløkka"); await p.evaluate(() => { draft.count = 3; }); await p.click("#suggest"); await wait(1800);
    const names = await p.evaluate(() => draft.holes.map(h => h.name + (h.ute ? "☀" : "")).sort());
    check(names.join(",") === ["Kjelleren", "Nærmest Pub", "Terrassen☀"].sort().join(","), `uten valget: de nærmeste, men terrassen er fortsatt merket (${names.join(", ")})`);
    // Claude's suggestions carry ute too, and the prompt asks for it.
    const r = await p.evaluate(async () => { let prompt = ""; const fake = { json: async q => { prompt = q; return { pubs: [{ name: "Sol", lat: 59.9, lon: 10.7, drink: "Pils", par: 3, ute: true }, { name: "Skygge", lat: 59.9, lon: 10.7, drink: "Pils", par: 3, ute: "kanskje" }] }; } };
      const a = await claudeSuggest(fake, { ...draft, ute: true }); const pa = prompt; await claudeSuggest(fake, { ...draft, ute: false });
      return { ute: a.pubs.map(x => !!x.ute), askField: /- ute: true only if/.test(pa), prefer: /prefer places with a terrace/.test(pa), preferOff: /prefer places with a terrace/.test(prompt) }; });
    check(r.ute.join() === "true,false" && r.askField && r.prefer && !r.preferOff, "Claude-forslag: spør etter uteservering, ber om det når valget er på, og tar bare imot et klart ja");
    await ctx.close(); }
  // In the game: the hole card and the map.
  const now = Date.now(), holes = [["Tilt", 1], ["Kulturhuset", 1], ["Bar Boca", 0]].map(([name, u]) => ({ name, drink: "Pils", par: 3, ...(u ? { ute: true } : {}) }));
  await fetch(`${DB}/games/utep.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Sommergolf", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 1, host: "x", awards: [] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 1, ready: true } }, players: { a: { name: "Jens", tid: "t1", scores: { 0: 3, 1: 3 }, joinedAt: 1 } } }) });
  { const { ctx, p } = await mk("no-preference");
    await ctx.addInitScript(() => localStorage.setItem("pubgolf.team.utep", '"t1"'));
    await p.goto("http://localhost:8080/#g-utep"); await wait(1500);
    const hc = await p.evaluate(() => ({ chip: document.querySelector(".hinfo .utechip")?.textContent.trim() || "", name: document.querySelector(".hinfo h2")?.textContent }));
    check(hc.name === "Kulturhuset" && hc.chip === "☀️ Uteservering", `hullkortet viser «${hc.chip}» på ${hc.name}`);
    await p.locator("nav.tabs button", { hasText: "Rute" }).click(); await wait(900);
    const mp = await p.evaluate(() => [...document.querySelectorAll(".path .lvl")].map(l => ({ sun: !!l.querySelector(".lvute"), aria: l.querySelector(".node").getAttribute("aria-label") })));
    check(mp.map(x => x.sun).join() === "true,true,false" && /har uteservering/.test(mp[0].aria) && !/uteservering/.test(mp[2].aria), "kartet merker barene med ☀️, og skjermleseren hører det");
    await ctx.close(); }
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
