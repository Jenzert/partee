// v566: under lagets fire tall står det hva de betyr mot par: «Etter 1 hull ligger laget på par / 2 under par / 3 over par», med et merke som spretter inn (står stille med redusert bevegelse). Straff og utfordringer teller med.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map((name, i) => ({ name, drink: "Pils", par: [3, 2, 1, 3][i] }));
  const seed = (gid, a, b, extra = {}) => put("games/" + gid, { meta: { name: "Julebordgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 1 } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: a, joinedAt: 0, ...extra }, b: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: b, joinedAt: 1 }, d: { name: "X", tid: "t2", team: "Skumtoppene", scores: { 0: 3 }, joinedAt: 0 } } });
  const b = await chromium.launch(), errs = [];
  const look = async (gid, rm) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1500);
    const r = await p.evaluate(() => { const e = document.querySelector(".tnpar"); if (!e) return null; const s = e.getBoundingClientRect(), t = document.querySelector(".tnight").getBoundingClientRect();
      return { txt: e.textContent.replace(/\s+/g, " ").trim(), cls: e.className, badge: e.querySelector(".tnpd")?.textContent, anim: getComputedStyle(e.querySelector(".tnpd")).animationName, below: s.top >= t.bottom - 1, inside: s.right <= innerWidth && s.left >= 0 }; });
    await ctx.close(); return r; };
  await seed("kpaa", { 0: 3 }, { 0: 3 });
  let r = await look("kpaa", "no-preference");
  check(r && /^E ?Etter 1 hull ligger laget på par\.$/.test(r.txt) && /even/.test(r.cls), `på par: «${r?.txt}»`);
  check(r && r.below && r.inside, "linja står under tallene og innenfor skjermen");
  check(r && r.anim === "tnpin", `merket spretter inn (${r?.anim})`);
  await seed("kpbb", { 0: 2, 1: 2 }, { 0: 3, 1: 1 });
  r = await look("kpbb", "reduce");
  check(r && /2 hull ligger laget 2 under par\. Godt jobba!/.test(r.txt) && r.badge === "−2" && /under/.test(r.cls), `under par: «${r?.txt}» merke ${r?.badge}`);
  check(r && r.anim === "none", `redusert bevegelse: merket står stille (${r?.anim})`);
  await seed("kpcc", { 0: 4 }, { 0: 4 }, { pen: { 0: 1 }, ch: {} });
  r = await look("kpcc", "reduce");
  check(r && /3 over par\. Neste bar er en ny sjanse\./.test(r.txt) && r.badge === "+3" && /over/.test(r.cls), `over par med straff: «${r?.txt}»`);
  await seed("kpdd", { 0: 4 }, { 0: 3 }, { ch: { 0: true } });
  r = await look("kpdd", "reduce");
  check(r && /på par/.test(r.txt), `utfordring trekker fra: «${r?.txt}»`);
  await seed("kpee", {}, {});
  r = await look("kpee", "reduce");
  check(r === null, "ingen linje før noe er ført");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
