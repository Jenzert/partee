// Keyboard and screen reader basics: every control has a name, focus is visible, sheets keep and return focus,
// and the «Beste lagbilde» vote can be cast with the keyboard alone.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const nameless = p => p.evaluate(() => [...document.querySelectorAll("button, [role=button], a[href], input, select, textarea")].filter(e => {
  if (!e.getClientRects().length || e.closest("[hidden],[aria-hidden=true]") || e.type === "hidden") return false;
  if (e.closest("details:not([open])") && !e.closest("summary")) return false; // folded away: not on screen, no text to read
  const lab = e.getAttribute("aria-label") || e.getAttribute("title") || e.getAttribute("placeholder") || (e.id && document.querySelector(`label[for="${e.id}"]`)?.textContent) || e.closest("label")?.textContent || "";
  const txt = (e.innerText || e.value || "").replace(/[\p{Extended_Pictographic}️‍\s←→↑↓✕×+−\-·]/gu, "");
  const alt = [...e.querySelectorAll("img[alt]")].map(i => i.alt).join("");
  return !(lab.trim() || txt.trim() || alt.trim() || e.getAttribute("aria-labelledby"));
}).slice(0, 5).map(e => (e.id ? "#" + e.id : e.className || e.tagName).toString().slice(0, 40) + " «" + (e.innerText || "").trim().slice(0, 6) + "»"));
// Tab through the page: each focused control shows a ring (outline or box-shadow differs from unfocused).
const ringless = p => p.evaluate(async () => {
  const out = [], seen = new Set(); document.activeElement?.blur(); window.scrollTo(0, 0);
  const f = [...document.querySelectorAll('button, [role=button][tabindex], a[href], input, select, textarea, [tabindex="0"]')].filter(e => e.getClientRects().length && !e.disabled && !e.closest("[hidden],[aria-hidden=true],#ctabar[hidden]")).slice(0, 40);
  for (const e of f) {
    const before = getComputedStyle(e), b = before.outlineStyle + before.outlineWidth + before.boxShadow;
    e.focus({ focusVisible: true }); await new Promise(r => setTimeout(r, 20));
    const a = getComputedStyle(e); const after = a.outlineStyle + a.outlineWidth + a.boxShadow;
    if (document.activeElement === e && (after === b || (a.outlineStyle === "none" && a.boxShadow === "none"))) out.push((e.id ? "#" + e.id : e.className || e.tagName).toString().slice(0, 40));
    e.blur();
  }
  return [...new Set(out)].slice(0, 6);
});
(async () => {
  const b = await chromium.launch();
  const mk = async (dev, extra) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([d, x]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); for (const [k, v] of Object.entries(x || {})) localStorage.setItem(k, v); }, [dev, extra]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); return p; };
  const screen = async (p, what) => { await wait(700); const n = await nameless(p); check(!n.length, `${what}: alle knapper og felt har navn ` + n.join(" | ")); const r = await ringless(p); check(!r.length, `${what}: fokus synes på alt man kan tabbe til ` + r.join(" | ")); };
  let p = await mk("tabdev"); await p.goto(SITE); await screen(p, "forsiden");
  await p.click("#new"); await screen(p, "ny runde");
  p = await mk("tabdev", { "pubgolf.team.livexx": '"t1"' }); await p.goto(SITE + "#g-livexx"); await screen(p, "hullet");
  await p.click('[data-tab="board"]'); await screen(p, "tavla");
  await p.click('[data-tab="teams"]'); await screen(p, "lagene");
  // A sheet keeps focus inside and gives it back to the button that opened it.
  await p.click('[data-tab="team"]'); await wait(600);
  const a = p.locator("#arrived"); if (await a.count()) { await a.click(); await wait(400); }
  const pen = p.locator("[data-rpen]").first(); await pen.focus(); await p.keyboard.press("Enter"); await wait(700);
  const inSheet = await p.evaluate(() => !!document.querySelector("#sheetbg")?.contains(document.activeElement));
  for (let k = 0; k < 12; k++) await p.keyboard.press("Tab");
  const stillIn = await p.evaluate(() => !!document.querySelector("#sheetbg")?.contains(document.activeElement));
  await p.keyboard.press("Escape"); await wait(600);
  const back = await p.evaluate(() => !!document.activeElement?.matches("[data-rpen]"));
  check(inSheet && stillIn && back, `straffearket: fokus går inn, blir inne ved Tab, og kommer tilbake til flagget (${inSheet}/${stillIn}/${back})`);
  // Vote for the best team photo with the keyboard.
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="${c}"/></svg>`).toString("base64");
  await put("games/tabvote", { meta: { name: "Tastatur", createdAt: Date.now(), holes: [{ name: "Tilt", drink: "Pils", par: 3 }], mode: "teams", status: "live", startedAt: Date.now(), host: "x", awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1, photo: ph("#c84") }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 2, photo: ph("#48c") } },
    players: { p1: { name: "Jens", tid: "t1", scores: {}, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: {}, joinedAt: 2 } } });
  p = await mk("tabdev2", { "pubgolf.team.tabvote": '"t1"' }); await p.goto(SITE + "#g-tabvote"); await wait(1200);
  await p.click('[data-tab="board"]'); await wait(800);
  const fig = p.locator('figure[data-picview][data-t="t2"]').first();
  check(await fig.count() && (await fig.getAttribute("tabindex")) === "0" && !!(await fig.getAttribute("role")), "lagbildet i kåringen kan nås med Tab");
  await fig.focus(); await p.keyboard.press("Enter"); await wait(800);
  const vote = p.locator("#picvote"); let ok = false;
  if (await vote.count()) { await vote.focus(); await p.keyboard.press("Enter"); await wait(1200); const v = await (await fetch(`${DB}/games/tabvote/votes/t1.json`)).json(); ok = v && v[0] === "t2"; }
  check(ok, "stemmen på «Beste lagbilde» kan gis med tastaturet");
  // The prize-giving: Enter/Space move it on, and at the end focus lands on «Se hele tavla».
  await put("games/tabvote/meta/status", "done"); await put("games/tabvote/meta/endedAt", Date.now() - 16 * 60000);
  const q = await mk("tabdev3", { "pubgolf.team.tabvote": '"t2"' }); await q.goto(SITE + "#g-tabvote"); await wait(1400);
  const role = await q.evaluate(() => { const c = document.querySelector(".ceremony"); return c && (c.getAttribute("role") || "") + "|" + (c.getAttribute("aria-label") || c.getAttribute("aria-labelledby") || ""); });
  check(!!role && /dialog/.test(role), "premieutdelingen er merket som dialog for skjermleser: " + role);
  for (let k = 0; k < 20 && !(await q.$("#cerclose")); k++) { await q.keyboard.press("Enter"); await wait(500); }
  await wait(600);
  check(!!(await q.$("#cerclose")), "premieutdelingen kan trykkes gjennom med Enter");
  const onClose = await q.evaluate(() => document.querySelector(".ceremony")?.contains(document.activeElement) && document.activeElement.tagName === "BUTTON");
  check(onClose, "fokus står på en knapp i premieutdelingen til slutt: " + await q.evaluate(() => document.activeElement?.id || document.activeElement?.tagName));
  await b.close(); process.exit(fails ? 1 : 0);
})();
