// iOS-appen tegner under hakket og hjemlinja. Med hakk (59 px) og hjemlinje (34 px) simulert skal toppen, fanelinja,
// «Vi er fremme», premieutdelingen, et høyt ark og alderssjekken holde seg unna begge, og ingenting skal overlappe.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const TOP = 59, BOT = 34, W = 393, H = 852;
const J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const teams = {}, players = {};
  ["Bogeybanden", "Skumtoppene", "Hole in Wine", "Par-ty People", "Birdiebanden", "Slurkene"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: "🐸🦊🐝🦄🐦🐢".match(/\p{Extended_Pictographic}/gu)[k], joinedAt: k, ready: true, hole: 1, photo: J }; players["p" + k] = { name: "S" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
  await put("games/hakkx", { meta: { name: "Runden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.hakkx", '"t1"'); window.Capacitor = { isNativePlatform: () => true }; });
  const p = await ctx.newPage();
  // Chromium has no notch, so every rule that uses env(safe-area-inset-*) is rewritten with the iPhone's numbers.
  const safe = () => p.evaluate(([T, B]) => { const fix = (list, owner) => { for (let i = 0; i < list.length; i++) { const r = list[i]; if (r.cssRules && !(r instanceof CSSStyleRule)) { fix(r.cssRules, r); continue; } if (r.cssText?.includes("safe-area-inset")) { const t = r.cssText.replace(/env\(safe-area-inset-top(,\s*0px)?\)/g, T + "px").replace(/env\(safe-area-inset-bottom(,\s*0px)?\)/g, B + "px").replace(/env\(safe-area-inset-(left|right)(,\s*0px)?\)/g, "0px"); owner.deleteRule(i); owner.insertRule(t, i); } } }; for (const sh of document.styleSheets) { try { fix(sh.cssRules, sh); } catch {} } }, [TOP, BOT]);
  const box = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }, s);
  await p.goto("http://localhost:8080/"); await wait(1200); await safe(); await wait(200);
  const age = await box(".agecard"); ok(age && age.top >= TOP && age.bottom <= H - BOT, "alderssjekken står mellom hakket og hjemlinja");
  await p.click("#age18"); await wait(500);
  await p.goto("http://localhost:8080/#g-hakkx"); await p.reload(); await wait(2500); await safe(); await wait(300);
  const bar = await p.evaluate(() => { const r = document.querySelector(".appbar button")?.getBoundingClientRect(); return r && r.top; });
  ok(bar >= TOP, `knappene i toppen starter under hakket (${Math.round(bar)} px)`);
  const tabs = await box("nav.tabs"), cta = await box(".ctabar.above button, .ctabar button");
  ok(tabs && tabs.bottom <= H - BOT, `fanelinja står over hjemlinja (${Math.round(H - tabs.bottom)} px luft)`);
  ok(cta && tabs && cta.bottom <= tabs.top, `«Vi er fremme» ligger over fanelinja, ikke oppå (${Math.round(tabs.top - cta.bottom)} px)`);
  await p.evaluate(() => window.scrollTo(0, 1e6)); await wait(400);
  const last = await p.evaluate(() => { const els = [...document.querySelectorAll("main > *")].filter(e => e.offsetHeight); const r = els.at(-1).getBoundingClientRect(); return r.bottom; });
  ok(last <= cta.top + 2, `nederst på siden blir ingenting gjemt bak knappen (${Math.round(cta.top - last)} px)`);
  await p.evaluate(() => teamPicSheet(data.G, "t2")); await wait(900); await safe(); await wait(200);
  const sh = await p.evaluate(() => { const s = document.querySelector(".bsheet"); if (!s) return null; const r = s.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, scroll: s.scrollHeight > s.clientHeight }; });
  ok(sh && sh.top >= TOP && sh.bottom <= H + 1, `et høyt ark går ikke opp under hakket (topp ${sh && Math.round(sh.top)} px)`);
  await p.keyboard.press("Escape"); await wait(500);
  await put("games/hakkx/meta/status", "done"); for (const k of Object.keys(teams)) await put(`games/hakkx/teams/${k}/done`, true);
  await wait(1200); await p.evaluate(() => { document.querySelector(".ceremony")?.remove(); ceremony(data.G); }); await wait(300); await safe();
  for (let k = 0; k < 16 && !(await p.$("#cerclose")); k++) { await p.locator(".ceremony").click({ position: { x: 195, y: 500 }, force: true }).catch(() => {}); await wait(700); }
  await wait(1200); await safe(); await wait(300);
  const cer = await p.evaluate(() => { const c = document.querySelector(".ceremony"); c.scrollTop = 0; const f = c.firstElementChild.getBoundingClientRect(); c.scrollTop = 1e6; const l = c.lastElementChild.getBoundingClientRect(); return { top: f.top, bottom: l.bottom, h: innerHeight }; });
  ok(cer.top >= TOP, `premieutdelingen starter under hakket (${Math.round(cer.top)} px)`);
  ok(cer.bottom <= H - BOT + 1, `premieutdelingen slutter over hjemlinja (${Math.round(H - cer.bottom)} px luft)`);
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
