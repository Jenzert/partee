// Lagbilde-avstemningen med VoiceOver og stor tekst: arket heter «Beste lagbilde, bilde 1 av 3», stemmeknappen sier hvilket lag, og ingenting går ut over kanten med 150 % tekst.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const T = { t1: ["Bogeybanden", "🐸", [2, 2], "#c84"], t2: ["Skumtoppene med veldig langt navn", "🦊", [3, 2], "#48c"], t3: ["Hole in Wine", "🐝", [3, 3], "#8c4"] }, teams = {}, players = {};
  for (const [tid, [name, emoji, sc, c]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 2, done: true, photo: ph(c) }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { ...sc }, joinedAt: 1 }; }
  await put("games/stemlx", { meta: { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, endedAt: Date.now(), host: "hostdev1", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "" }, { title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"devsl1"'); localStorage.setItem("pubgolf.team.stemlx", '"t1"'); localStorage.setItem("pubgolf.cer.stemlx", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-stemlx"); await wait(1500);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` });
    await p.click('[data-tab="board"]').catch(() => {}); await wait(900);
    await p.locator(".photorow").first().scrollIntoViewIfNeeded().catch(() => {}); await wait(400);
    await p.click('figure[data-picview][data-t="t2"]'); await wait(900);
    const snap = await p.locator(".bsheet").first().ariaSnapshot();
    if (z === 100) {
      check(/dialog "Beste lagbilde ?, bilde 1 av 3 · 0 stemmer"/.test(snap), "arket leses som «Beste lagbilde, bilde 1 av 3»");
      check(/button "Stem på dette bildet: Skumtoppene med veldig langt navn"/.test(snap), "stemmeknappen sier hvilket lag");
    }
    const r = await p.evaluate(() => { const v = document.querySelector("#picvote"), bb = v.getBoundingClientRect(), lh = parseFloat(getComputedStyle(v).lineHeight), fs = parseFloat(getComputedStyle(v).fontSize); return { sw: document.documentElement.scrollWidth, inside: bb.left >= 0 && bb.right <= innerWidth, ratio: lh / fs }; });
    check(r.sw <= 320 && r.inside, `${z} %: arket og stemmeknappen holder seg innenfor 320 px`);
    check(r.ratio >= 1.1, `${z} %: stemmeknappen har luft mellom linjene (${r.ratio.toFixed(2)})`);
    await p.click("#picvote"); await wait(1000);
    if (z === 100) { await p.click('figure[data-picview][data-t="t2"]').catch(() => {}); await wait(900);
      const s2 = await p.locator(".bsheet").first().ariaSnapshot().catch(() => "");
      check(/button "Dere har stemt på dette, angre: Skumtoppene med veldig langt navn"/.test(s2), "etter stemmen sier knappen at dere har stemt, og at den kan angres"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
