// v596: a referee round with no teams shows no awards on the board, so the referee screen no longer offers «Del ut kåringene» (it led to a board without them). On the last hole a calm line says why; a round with teams keeps the shortcut.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  const g = (current, players, teams) => ({ meta: { name: "Fredagsgolf", host: "hostdev", mode: "ref", status: "live", current, startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste antrekk", bonus: 1 }] }, players, ...(teams ? { teams } : {}) });
  const solo = { p1: { name: "Jens", scores: sc([2, 3]), joinedAt: 1 }, p2: { name: "Kari", scores: sc([3, 2]), joinedAt: 2 } };
  await put("games/dkno", g(2, solo)); await put("games/dknm", g(1, solo));
  await put("games/dkyes", g(2, { p1: { name: "Jens", team: "Røde", scores: sc([2, 3]), joinedAt: 1 }, p2: { name: "Kari", team: "Blå", scores: sc([3, 2]), joinedAt: 2 } }));
  const b = await chromium.launch();
  const look = async gid => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-" + gid); await wait(1800);
    await p.evaluate(() => document.querySelector("#refaw, .refawnone, .legend")?.scrollIntoView({ block: "center" })); await wait(300);
    if (SHOT) await p.screenshot({ path: `${SHOT}/dommerkaring-${gid}.png` });
    const r = { btn: !!(await p.$("#refaw")), note: await p.evaluate(() => document.querySelector(".refawnone")?.textContent.trim() || "") };
    if (r.btn) { await p.click("#refaw"); await wait(1200); r.land = await p.evaluate(() => !!document.getElementById("awardsec")); }
    await ctx.close(); return r;
  };
  const no = await look("dkno"), mid = await look("dknm"), yes = await look("dkyes");
  check(!no.btn, "uten lag: ingen «Del ut kåringene»-knapp som fører til ingenting");
  check(/deles ut til lag/.test(no.note) && /står over/.test(no.note), "uten lag, siste hull: en rolig linje forklarer hvorfor: " + no.note);
  check(!mid.btn && !mid.note, "uten lag, før siste hull: ingenting om kåringer");
  check(yes.btn && yes.land, "med lag: knappen er der og lander på kåringene på tavla");
  await b.close(); process.exit(fails ? 1 : 0);
})();
