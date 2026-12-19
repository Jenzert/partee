// «Reduser bevegelse» on: every screen that normally animates in still shows its content, and nothing waits for an animation that never runs.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
// Text that a reader should see but that sits at (almost) zero opacity or zero scale.
const ghosts = p => p.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el.children.length || !el.textContent.trim() || el.closest("[hidden],[aria-hidden=true],template,script,style,noscript")) continue;
    if (document.querySelector(".refmini.show") && el.closest(".appbar .bartitle")) continue; // scrolled past the hole: the mini header stands in for the title on purpose
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    let o = 1, n = el; while (n && n.nodeType === 1) { const cs = getComputedStyle(n); o *= +cs.opacity; if (cs.visibility === "hidden" || cs.display === "none") o = 0; const t = cs.transform; if (/matrix\(0, 0, 0, 0/.test(t)) o = 0; n = n.parentElement; }
    if (o < 0.15) out.push(`«${el.textContent.trim().slice(0, 28)}» (${(el.className || el.tagName).toString().slice(0, 30)}, ${o.toFixed(2)})`);
  }
  return [...new Set(out)].slice(0, 8);
});
(async () => {
  const b = await chromium.launch();
  const page = async (gid, team, dev = "calmdev") => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t, d]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team, dev]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); return p;
  };
  const see = async (p, what) => { await wait(700); const g = await ghosts(p); check(!g.length, what + ": alt innhold er synlig " + g.join(" | ")); };
  // Home and a new round.
  let p = await page("", null); await p.goto(SITE); await see(p, "forsiden");
  await p.click("#new"); await see(p, "ny runde");
  // A team hole, finishing it, and the next tee.
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål med bartenderen." } }));
  await put("games/calmxx", null);
  await put("games/calmxx", { meta: { name: "Rolig", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now(), host: "calmdev", awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Jens", tid: "t1", scores: {}, joinedAt: 1 }, p2: { name: "Ola", tid: "t1", scores: {}, joinedAt: 2 }, q1: { name: "Kari", tid: "t2", scores: { 0: 1 }, joinedAt: 3 } } });
  p = await page("calmxx", "t1"); await p.goto(SITE + "#g-calmxx"); await see(p, "hull 1");
  await p.locator("[data-rs=p1][data-d='-1']").click(); await p.locator("[data-rs=p2][data-d='1']").click(); await see(p, "slurker ført");
  await p.click("#finish"); await wait(2200); await see(p, "neste tee etter birdie");
  const go = p.locator("#teego"); if (await go.count()) await go.click(); await see(p, "hull 2");
  check(/Boca/.test(await p.innerText("#app")), "hull 2 vises etter «Vi går»");
  const a = p.locator("#arrived"); if (await a.count()) await a.click();
  await p.click("#finish"); await wait(500);
  check(await p.evaluate(() => { const t = document.getElementById("toast"); return !!t && !t.hidden && +getComputedStyle(t).opacity > .5 && /mangler/.test(t.textContent); }), "varselet «mangler» vises uten animasjon");
  await p.locator("[data-rs=p1][data-d='1']").click(); await p.locator("[data-rs=p2][data-d='1']").click(); await wait(500);
  check(await p.evaluate(() => { const t = document.getElementById("toast"); return !t || t.hidden || +getComputedStyle(t).opacity < .1 || !/mangler/.test(t.textContent); }), "varselet forsvinner når alle har slurker, også uten animasjon");
  await put("games/calmxx/teams/t2", { name: "Skumtoppene", emoji: "🦊", hole: 1, done: true, joinedAt: 2 }); await put("games/calmxx/players/q1/scores", { 0: 1, 1: 2 }); await wait(800);
  await p.click("#finish"); await wait(1500);
  await see(p, "i mål");
  // The prize-giving on a fresh phone, tapped through to the end.
  const q = await page("calmxx", "t2", "calmdev2"); await q.goto(SITE + "#g-calmxx"); await wait(1200);
  check(!!(await q.$(".ceremony")), "premieutdelingen starter");
  let k = 0; for (; k < 30 && !(await q.$("#cerclose")); k++) { if (k < 6) await see(q, `premieutdelingen, steg ${k + 1}`); await q.locator(".ceremony").click({ force: true, position: { x: 180, y: 420 } }).catch(() => {}); await wait(500); }
  await see(q, "premieutdelingen, vinneren"); await q.click("#cerclose"); await wait(900);
  check(!(await q.$(".ceremony")), `premieutdelingen kan trykkes gjennom (${k} trykk)`);
  await see(q, "tavla etter premieutdelingen");
  await b.close(); process.exit(fails ? 1 : 0);
})();
