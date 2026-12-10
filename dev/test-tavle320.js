// The board, route and teams tabs on a 320 px phone during a live team night, for a spectator and for a team: tap targets and text.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const probe = p => p.evaluate(() => {
  const out = [], W = innerWidth, H = innerHeight;
  for (const el of document.querySelectorAll("#app button, #app [role=button], #app input, #app select, #ctabar button, .bsheet button")) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (!r.width || cs.visibility === "hidden" || +cs.opacity < .05 || el.disabled || el.closest("[hidden],[aria-hidden=true]")) continue;
    const af = getComputedStyle(el, "::after"), grow = af.content !== "none" && af.position === "absolute" ? -2 * Math.min(0, parseFloat(af.top) || 0) : 0; // invisible extra tap area
    if (Math.min(r.width, r.height) + grow < 40) out.push(`liten: ${(el.id ? "#" + el.id : el.className || el.tagName).toString().slice(0, 40)} «${(el.textContent || el.ariaLabel || "").trim().slice(0, 18)}» ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.right > W + 1) out.push("bred: " + (el.id || el.className));
  }
  for (const el of document.querySelectorAll("#app *")) {
    const cs = getComputedStyle(el);
    if (el.clientWidth > 2 && el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== "visible" && cs.textOverflow !== "ellipsis" && !/\d/.test(cs.webkitLineClamp || "")) out.push("kuttet: «" + el.textContent.trim().slice(0, 24) + "»");
  }
  return [...new Set(out)];
});
(async () => {
  const b = await chromium.launch();
  for (const [who, team] of [["tilskuer", null], ["lag", "t1"]]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(t => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"tavledev"'); if (t) localStorage.setItem("pubgolf.team.livexx", JSON.stringify(t)); }, team);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-livexx"); await wait(1500);
    for (const tab of ["board", "route", "teams"]) {
      if (!(await p.$(`[data-tab="${tab}"]`))) continue;
      await p.click(`[data-tab="${tab}"]`); await wait(900);
      if (SHOT) await p.screenshot({ path: `${SHOT}/${who}-${tab}.png`, fullPage: true });
      const r = await probe(p); check(!r.length, `${who}, ${tab}: store nok knapper, ingenting kuttet ` + r.join(" | "));
    }
    if (!team) { // a score comes in while the spectator reads the board: the page shouldn't jump under their thumb
      await p.click('[data-tab="board"]'); await wait(800); await p.evaluate(() => scrollTo(0, 500)); await wait(600);
      await p.evaluate(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __cls += e.value; })).observe({ type: "layout-shift" }); });
      const y0 = await p.evaluate(() => scrollY);
      await fetch(`${DB}/games/livexx/players/t1p1/scores/2.json`, { method: "PUT", body: "3" });
      await fetch(`${DB}/games/livexx/feed/zz${Date.now()}.json`, { method: "PUT", body: JSON.stringify({ at: Date.now(), text: "Bogeybanden har spilt hull 3", emo: "🐸", team: "t1" }) });
      await wait(2500);
      const cls = await p.evaluate(() => __cls), y1 = await p.evaluate(() => scrollY);
      check(/har spilt hull 3/.test(await p.innerText("#app")), "oppdateringen kom fram til tavla");
      check(cls < 0.1, `tavla rykker ikke når en slurk og et avisinnlegg kommer inn (CLS ${cls.toFixed(3)})`);
    }
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
