// A phone on its side (740×360 and 844×390): the hole, the sheets, the photo vote and the prize-giving can all be reached.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
// Scrolled to the bottom: no button in the page lies under the fixed bottom bars, and nothing is wider than the screen.
const page = p => p.evaluate(async () => {
  scrollTo(0, 1e6); await new Promise(r => setTimeout(r, 300));
  const out = [], W = innerWidth, bars = [...document.querySelectorAll("#ctabar, .tabs, nav.tabs")].filter(e => e.offsetHeight && getComputedStyle(e).display !== "none").map(e => e.getBoundingClientRect());
  for (const b of document.querySelectorAll("#app button, #app input")) { const r = b.getBoundingClientRect(); if (!r.height || getComputedStyle(b).visibility === "hidden") continue;
    if (bars.some(q => r.bottom > q.top + 4 && r.top < q.bottom && r.right > q.left && r.left < q.right)) out.push(`under bunnlinja: «${(b.textContent || b.placeholder || "").trim().slice(0, 20)}»`);
    if (r.right > W + 1 && !b.closest(".hchips.wide")) out.push("bred: " + (b.id || b.className)); }
  scrollTo(0, 0); return [...new Set(out)].slice(0, 5);
});
// Every button in an open sheet (or overlay) can be scrolled fully into view.
const sheet = (p, sel) => p.evaluate(async sel => {
  const out = [], H = innerHeight, root = document.querySelector(sel); if (!root) return ["fant ikke " + sel];
  for (const b of root.querySelectorAll("button")) { const cs = getComputedStyle(b); if (!b.offsetHeight || cs.visibility === "hidden" || +cs.opacity < .05 || b.disabled) continue; b.scrollIntoView({ block: "nearest" }); await new Promise(r => setTimeout(r, 60));
    const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, Math.min(H - 1, r.top + r.height / 2));
    if (r.top < -1 || r.bottom > H + 1 || !(hit && (hit === b || b.contains(hit)))) out.push(`«${b.textContent.trim().slice(0, 20)}» (${Math.round(r.top)}–${Math.round(r.bottom)} av ${H})`); }
  return out.slice(0, 5);
}, sel);
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål med bartenderen." } }));
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
  const b = await chromium.launch();
  for (const [w, h] of [[740, 360], [844, 390]]) {
    const players = {}; ["Jens", "Ola", "Ingrid-Marie", "Kristoffer"].forEach((n, j) => players["p" + j] = { name: n, tid: "t1", scores: { 0: 3 }, joinedAt: j + 1 });
    players.q0 = { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 9 };
    await put("games/landxx", null);
    await put("games/landxx", { meta: { name: "Liggende", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "other", awards: [{ title: "Beste lagbilde", bonus: 2 }] },
      teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1, holeAt: Date.now() - 300e3, photo: ph("#c84") }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2, photo: ph("#48c") } }, players });
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"landdev"'); localStorage.setItem("pubgolf.team.landxx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    const shot = async n => { if (SHOT) await p.screenshot({ path: `${SHOT}/${w}-${n}.png` }); };
    await p.goto(SITE + "#g-landxx"); await wait(1500);
    const a = p.locator("#arrived"); if (await a.count()) await a.click(); await wait(500);
    let r = await page(p); check(!r.length, `${w}×${h} hullet: alt kan nås ` + r.join(" | ")); await shot("hull");
    const cta = await p.locator("#finish").boundingBox(); check(cta && cta.y + cta.height <= h, `${w}×${h} «Ferdig»-knappen synes`);
    await p.locator("[data-rpen=p2]").click(); await wait(700); await shot("straff");
    r = await sheet(p, "#sheetbg"); check(!r.length, `${w}×${h} straffearket: alle knappene kan nås ` + r.join(" | "));
    await p.keyboard.press("Escape"); await wait(600);
    if (await p.$("#whoorders")) { await p.click("#whoorders"); await wait(2600); await shot("bestiller"); r = await sheet(p, "#sheetbg"); check(!r.length, `${w}×${h} «Hvem bestiller?»: alle knappene kan nås ` + r.join(" | ")); await p.keyboard.press("Escape"); await wait(600); }
    await p.click('[data-tab="board"]'); await wait(900);
    r = await page(p); check(!r.length, `${w}×${h} tavla: alt kan nås ` + r.join(" | "));
    const fig = p.locator('figure[data-picview][data-t="t2"]').first();
    if (await fig.count()) { await fig.scrollIntoViewIfNeeded(); await fig.click(); await wait(900); await shot("bilde"); r = await sheet(p, "#sheetbg"); check(!r.length, `${w}×${h} bildearket for «Beste lagbilde»: alle knappene kan nås ` + r.join(" | ")); await p.keyboard.press("Escape"); await wait(600); }
    else check(false, `${w}×${h} fant lagbildet på tavla`);
    // Finish the night and run the prize-giving.
    await put("games/landxx/meta/status", "done"); await put("games/landxx/meta/endedAt", Date.now() - 16 * 60000); // v627: past the wait for award votes
    const q = await ctx.newPage(); await q.addInitScript(() => localStorage.removeItem("pubgolf.cer.landxx"));
    await q.goto(SITE + "#g-landxx"); await wait(1500);
    for (let k = 0; k < 30 && !(await q.$(".reveal:not(.place) h1")); k++) { await q.locator(".ceremony").click({ force: true, position: { x: w / 2, y: h / 2 } }).catch(() => {}); await wait(400); }
    await wait(900); const nm = await q.locator(".reveal:not(.place) h1").first().boundingBox().catch(() => null);
    check(nm && nm.y >= 0 && nm.y + nm.height <= h, `${w}×${h} vinnernavnet synes uten å rulle (v462)`);
    for (let k = 0; k < 30 && !(await q.$("#cerclose")); k++) { await q.locator(".ceremony").click({ force: true, position: { x: w / 2, y: h / 2 } }).catch(() => {}); await wait(500); }
    if (SHOT) await q.screenshot({ path: `${SHOT}/${w}-cer.png` });
    r = await sheet(q, ".ceremony"); check(!r.length, `${w}×${h} premieutdelingen: «Se hele tavla» og «Del» kan nås ` + r.join(" | "));
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
