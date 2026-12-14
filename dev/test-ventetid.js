// v577: når laget er i mål, sier «Mens dere venter» omtrent når hvert lag som er ute er i mål («i mål ca. 22:40», etter lagets egen fart), og lang tid på en bar står som «1 t 20 min» i stedet for «80 min».
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const now = Date.now();
  await put("games/vtaa", { meta: { name: "Julebordgolf", createdAt: now, holes, mode: "teams", status: "live", startedAt: now - 3 * 3600e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 4, done: true }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 2, holeAt: now - 80 * 60000 }, t3: { name: "Humlene", emoji: "🐝", joinedAt: 2, ready: true, hole: 3, holeAt: now - 10 * 60000, times: { 0: 30 * 60000, 1: 30 * 60000, 2: 30 * 60000 } } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3, 1: 3, 2: 3, 3: 3 }, joinedAt: 0 }, b: { name: "Per", tid: "t2", team: "Skumtoppene", scores: { 0: 3, 1: 3, 2: 3 }, joinedAt: 0 }, c: { name: "Siri", tid: "t3", team: "Humlene", scores: { 0: 3, 1: 3, 2: 3, 3: 3 }, joinedAt: 0 } } });
  const b = await chromium.launch(), errs = [];
  const open = async rm => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm, timezoneId: "Europe/Oslo" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer.vtaa", "1"); localStorage.setItem("pubgolf.team.vtaa", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-vtaa"); await wait(1500); return [ctx, p]; };
  const hm = (p, t) => p.evaluate(t => new Date(Math.round(t / 300000) * 300000).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" }), t);
  let [ctx, p] = await open("no-preference");
  const rows = await p.evaluate(() => [...document.querySelectorAll(".waitlist .wrow")].map(r => ({ name: r.querySelector("strong").textContent, where: r.querySelector(".wname>span").textContent, eta: (r.querySelector(".weta")?.textContent || "").replace(/\s+/g, " "), anim: r.querySelector(".weta") ? getComputedStyle(r.querySelector(".weta")).animationName : "", inside: r.getBoundingClientRect().right <= innerWidth })));
  const sk = rows.find(r => r.name === "Skumtoppene"), hu = rows.find(r => r.name === "Humlene");
  // Skumtoppene: no finished-hole times, 80 min on hole 3: 20 min a bar from now - 20 min, 2 holes left.
  const want1 = await hm(p, now - 20 * 60000 + 2 * 20 * 60000);
  check(sk && sk.eta === "i mål ca. " + want1, `Skumtoppene: «${sk?.eta}» (ventet ${want1})`);
  // Humlene: 30 min a bar, 10 min in on the last hole.
  const want2 = await hm(p, now - 10 * 60000 + 30 * 60000);
  check(hu && hu.eta === "i mål ca. " + want2, `Humlene: «${hu?.eta}» (ventet ${want2})`);
  check(sk && /Kniven · 1 t 20 min$/.test(sk.where), `lang tid på baren: «${sk?.where}»`);
  check(hu && /· 10 min$/.test(hu.where), `kort tid er som før: «${hu?.where}»`);
  check(rows.every(r => r.inside) && sk.anim === "wetain", `innenfor skjermen, glir inn (${sk?.anim})`);
  await ctx.close();
  [ctx, p] = await open("reduce");
  const an = await p.evaluate(() => getComputedStyle(document.querySelector(".waitlist .weta")).animationName);
  check(an === "none", `redusert bevegelse: står stille (${an})`);
  await ctx.close();
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
