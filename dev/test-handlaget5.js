// v624: håndlaget, runde 5. No text anywhere in the app is set in spaced capitals or tilted: the hole number, the
// drink's par, the «Klar» and challenge stamps, ribbons and small labels all stand upright in ordinary letters.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const audit = () => {
  const bad = [];
  const angle = t => { if (!t || t === "none") return 0; const m = t.match(/matrix\(([^,]+),\s*([^,]+)/); return m ? Math.abs(Math.atan2(+m[2], +m[1]) * 180 / Math.PI) : 0; };
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
    const own = [...el.childNodes].some(n => n.nodeType === 3 && /\p{L}{2}/u.test(n.textContent));
    const pse = ["::before", "::after"].map(p => getComputedStyle(el, p)).filter(p => /"[^"]*\p{L}{2}/u.test(p.content || ""));
    const name = (el.id ? "#" + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""));
    const caps = c => c.textTransform === "uppercase" && parseFloat(c.letterSpacing || 0) > 0.6;
    if (own && caps(cs)) bad.push("versaler " + name + " «" + el.textContent.trim().slice(0, 20) + "»");
    for (const p of pse) if (caps(p)) bad.push("versaler " + name + "::pseudo");
    let tilt = 0; for (let e = el; e && e !== document.body; e = e.parentElement) tilt += angle(getComputedStyle(e).transform);
    if ((own || pse.length) && tilt > 1.5) bad.push("skrå " + name + " «" + el.textContent.trim().slice(0, 20) + "» " + tilt.toFixed(1) + "°");
    for (const p of pse) if (angle(p.transform) > 1.5) bad.push("skrå " + name + "::pseudo");
  }
  return [...new Set(bad)];
};
(async () => {
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara", "Torggata Blå"].map((name, i) => ({ name, drink: "Pils 0,5", par: 3, challenge: i === 1 ? { type: "bar", text: "Skål med bartenderen" } : undefined }));
  const teams = { t1: { name: "Skumtoppene", emoji: "🦊", hole: 4, done: true, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 4, done: true, joinedAt: 2, ready: true } };
  const players = { p1: { name: "Jens", tid: "t1", joinedAt: 1, scores: { 0: 2, 1: 3, 2: 2, 3: 3 } }, p2: { name: "Kari", tid: "t1", joinedAt: 2, scores: { 0: 3, 1: 2, 2: 3, 3: 2 } }, p3: { name: "Ola", tid: "t2", joinedAt: 3, scores: { 0: 4, 1: 3, 2: 4, 3: 3 } } };
  await put("games/hfdone", { meta: { name: "Fredagsgolf", host: "hostdev1", mode: "teams", status: "done", startedAt: Date.now() - 9e6, endedAt: Date.now() - 6e4, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams, players });
  await put("games/hflive", { meta: { name: "Fredagsgolf", host: "hostdev1", mode: "teams", status: "live", startedAt: Date.now() - 6e5, holes }, teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, ready: true } }, players: { p1: { name: "Jens", tid: "t1", joinedAt: 1, scores: { 0: 2 } }, p3: { name: "Ola", tid: "t2", joinedAt: 3 } } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { for (const [k, v] of Object.entries({ "pubgolf.tip": "true", "pubgolf.age18": "true", "pubgolf.dev": '"hostdev1"', "pubgolf.team.lobbyx": '"t2"', "pubgolf.team.livexx": '"t2"', "pubgolf.team.hflive": '"t1"', "pubgolf.team.hfdone": '"t1"', "pubgolf.cer.hfdone": "true", "pubgolf.cer.livexx": "true" })) localStorage.setItem(k, v); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  for (const [label, url, tab] of [["forsiden", SITE], ["lobbyen", SITE + "#g-lobbyx"], ["hullet", SITE + "#g-livexx"], ["hullet med utfordring", SITE + "#g-hflive"], ["tavla", SITE + "#g-livexx", "board"], ["ruta", SITE + "#g-livexx", "route"], ["lagene", SITE + "#g-livexx", "teams"], ["resultatet", SITE + "#g-hfdone", "board"], ["lagene etterpå", SITE + "#g-hfdone", "teams"]]) {
    await p.goto(url); await p.reload(); await wait(1800);
    await p.keyboard.press("Escape").catch(() => {}); await wait(300);
    if (tab) { await p.click(`[data-tab="${tab}"]`).catch(() => {}); await wait(1000); }
    await p.evaluate(() => { document.querySelectorAll("*").forEach(e => e.getAnimations?.().forEach(a => { try { a.finish(); } catch {} })); });
    const bad = await p.evaluate(audit);
    check(bad.length === 0, `${label}: ingen sperrede versaler eller skrå tekst` + (bad.length ? " — " + bad.join(" | ") : ""));
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
