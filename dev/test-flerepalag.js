// v572: et lag med bare én spiller i lobbyen får spørsmålet «Er dere flere på laget?». Trykk tar deg til navnefeltet (fokus og gull ring). Ikke for lag med to eller flere, eller for lag som allerede er klare. Pila hopper, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  await put("games/fpaa", { meta: { name: "Julebordgolf", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "hostdev" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: false }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true }, t3: { name: "Humlene", emoji: "🐝", joinedAt: 2, ready: false } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 0 }, b: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 }, c: { name: "Per", tid: "t2", team: "Skumtoppene", scores: {}, joinedAt: 0 }, d: { name: "Siri", tid: "t3", team: "Humlene", scores: {}, joinedAt: 0 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (tm, rm) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(t => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"other"'); localStorage.setItem("pubgolf.team.fpaa", JSON.stringify(t)); }, tm);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-fpaa"); await wait(1500); return [ctx, p]; };
  let [ctx, p] = await open("t3", "no-preference");
  const am = await p.evaluate(() => { const e = document.getElementById("addmore"); if (!e) return null; const r = e.getBoundingClientRect(); return { txt: e.textContent.replace(/\s+/g, " ").trim(), h: r.height, w: r.width, anim: getComputedStyle(e.querySelector(".amup")).animationName, inside: r.right <= innerWidth && r.left >= 0 }; });
  check(am && /^↑ ?Er dere flere på laget\?/.test(am.txt) && /Nå er bare Siri med\./.test(am.txt), `Humlene (én spiller) får spørsmålet: «${am?.txt}»`);
  check(am && am.h >= 44 && am.inside, `stor nok og innenfor skjermen (${am?.h}px)`);
  check(am?.anim === "amup", `pila hopper (${am?.anim})`);
  await p.click("#addmore"); await wait(900);
  const f = await p.evaluate(() => { const i = document.getElementById("in-mate"), r = i.getBoundingClientRect(); return { focus: document.activeElement === i, seen: r.top >= 0 && r.bottom <= innerHeight, hi: i.closest("form").classList.contains("matehi") }; });
  check(f.focus && f.seen && f.hi, `trykk gir fokus på navnefeltet, synlig og markert (${JSON.stringify(f)})`);
  await p.fill("#in-mate", "Tor"); await p.press("#in-mate", "Enter"); await wait(1200);
  check(!(await p.$("#addmore")), "med to spillere er spørsmålet borte");
  await ctx.close();
  [ctx, p] = await open("t2", "reduce");
  check(!(await p.$("#addmore")), "lag som er klare får det ikke");
  await ctx.close();
  // t3 now has two players; put back to one for the reduced-motion check
  await fetch(`${DB}/games/fpaa/players.json`).then(r => r.json()).then(async pl => { for (const [k, v] of Object.entries(pl)) if (v.tid === "t3" && v.name !== "Siri") await fetch(`${DB}/games/fpaa/players/${k}.json`, { method: "DELETE" }); });
  [ctx, p] = await open("t3", "reduce");
  const an = await p.evaluate(() => { const e = document.querySelector("#addmore .amup"); return e ? getComputedStyle(e).animationName : "missing"; });
  check(an === "none", `redusert bevegelse: pila står stille (${an})`);
  await ctx.close();
  [ctx, p] = await open("t1", "reduce");
  check(!(await p.$("#addmore")), "lag med to spillere får det ikke");
  await ctx.close();
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
