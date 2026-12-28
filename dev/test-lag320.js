// A team phone on a 320 px screen through one hole: arrive, four sips, challenge, penalty, who orders, a bar photo, a shout and the walk on.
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
    if (r.right > W + 1 && !el.closest(".hchips.wide")) out.push("bred: " + (el.id || el.className)); // v626: the hole buttons scroll sideways on purpose
  }
  for (const el of document.querySelectorAll("#app *")) {
    const cs = getComputedStyle(el);
    if (el.clientWidth > 2 && el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== "visible" && cs.textOverflow !== "ellipsis" && !/\d/.test(cs.webkitLineClamp || "")) out.push("kuttet: «" + el.textContent.trim().slice(0, 24) + "»");
  }
  return [...new Set(out)];
});
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål med bartenderen." } }));
  const players = {}; ["Jens", "Ola", "Ingrid-Marie", "Kristoffer"].forEach((n, j) => players["p" + j] = { name: n, tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: j + 1 });
  players.q0 = { name: "Kari", tid: "t2", team: "Skumtoppene", scores: {}, joinedAt: 9 };
  await put("games/lagsmal", null);
  await put("games/lagsmal", { meta: { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "other", awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1, holeAt: Date.now() - 300e3 }, t2: { name: "Skumtoppene med veldig langt navn", emoji: "🦊", hole: 0, joinedAt: 2 } }, players });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"lagdev"'); localStorage.setItem("pubgolf.team.lagsmal", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-lagsmal"); await wait(1500);
  const shot = async n => { if (SHOT) await p.screenshot({ path: `${SHOT}/${n}.png` }); };
  const step = async (n, t) => { await wait(500); const r = await probe(p); check(!r.length, t + " " + r.join(" | ")); await shot(n); };
  await step("l1", "på vei: store nok knapper, ingenting kuttet");
  await p.click("#arrived"); await step("l2", "fremme: store nok knapper, ingenting kuttet");
  for (let j = 0; j < 4; j++) await p.locator(`[data-rs=p${j}][data-d='1']`).click();
  await p.locator("[data-rch=p0]").click(); await step("l3", "fire slurker og en stjerne: ingenting kuttet");
  await p.locator("[data-rpen=p2]").click(); await step("l4", "straffearket: store nok knapper");
  await p.locator('[data-pk="1"]').click(); await wait(600);
  if (await p.$("#whoorders")) { await p.click("#whoorders"); await wait(2600); await step("l5", "«Hvem bestiller?»: ingenting kuttet"); await p.keyboard.press("Escape"); await wait(600); }
  if (await p.$("#holecam")) { const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#holecam")]); await fc.setFiles(__dirname + "/team1.jpg"); await wait(1200); await step("l6", "etter bilde fra baren: ingenting kuttet"); }
  const ch = p.locator("[data-cheer]").first(); if (await ch.count()) { await ch.click(); await step("l7", "etter rop: ingenting kuttet"); }
  await p.click("#finish"); await wait(2200); await step("l8", "neste hull-kortet: store nok knapper, ingenting kuttet");
  const g = await (await fetch(`${DB}/games/lagsmal.json`)).json();
  check(g.teams.t1.hole === 2, "laget gikk videre til hull 3");
  check([0, 1, 2, 3].every(j => Number.isFinite(g.players["p" + j].scores?.[1])) && g.players.p0.ch?.[1] && g.players.p2.pen?.[1], "slurker, stjerne og straff er lagret");
  await b.close(); process.exit(fails ? 1 : 0);
})();
