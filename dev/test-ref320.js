// Referee mode on a 320 px phone with seven players: every tap target is big enough, nothing is cut, and the night runs to the prize-giving.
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
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 2]].map(([name, par], i) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål med bartenderen." } }));
  const players = {}; ["Anne", "Bjørn", "Cato", "Dina", "Eirik Kristoffersen", "Frida", "Gunnar"].forEach((n, j) => players["p" + j] = { name: n, scores: {}, joinedAt: j + 1 });
  await put("games/refsmal", null);
  await put("games/refsmal", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), current: 0, host: "refdev", awards: [] }, teams: {}, players });
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"refdev"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-refsmal"); await wait(1500);
  const shot = async n => { if (SHOT) await p.screenshot({ path: `${SHOT}/${n}.png`, fullPage: true }); };
  const tee = async () => { await wait(1800); const g = p.locator("#teego"); if (await g.count()) await g.click(); await wait(500); };
  let r = await probe(p); check(!r.length, "hull 1, ingen ført: store nok knapper, ingenting kuttet " + r.join(" | ")); await shot("r1");
  for (let h = 0; h < 3; h++) {
    for (let j = 0; j < 7; j++) await p.locator(`[data-rs=p${j}][data-d='1']`).click();
    await p.locator("[data-rch=p1]").click(); await p.locator("[data-rpen=p2]").click(); await wait(600);
    if (!h) { r = await probe(p); check(!r.length, "straffearket: store nok knapper " + r.join(" | ")); await shot("rpen"); }
    await p.locator('[data-pk="0"]').click(); await wait(700);
    r = await probe(p); check(!r.length, `hull ${h + 1}, alle ført med stjerne og straff: ingenting for lite eller kuttet ` + r.join(" | "));
    await p.click("#refnext"); await wait(700);
    if (h < 2) await tee(); else await wait(1500);
  }
  await shot("r2");
  const g = await (await fetch(`${DB}/games/refsmal.json`)).json();
  check(g.meta.status === "done", "runden er ferdig etter siste hull");
  check(Object.values(g.players).every(pl => [0, 1, 2].every(i => Number.isFinite(pl.scores?.[i]))), "alle sju har slurker på alle tre hull");
  check([0, 1, 2].every(i => g.players.p1.ch?.[i] && g.players.p2.pen?.[i]), "stjerne og straff er lagret på hvert hull");
  check(!!(await p.$(".ceremony")), "premieutdelingen starter");
  r = await probe(p); check(!r.length, "premieutdelingen: ingenting kuttet " + r.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
