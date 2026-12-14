// v568: kartet på Rute sier når laget er på hver bar som er igjen og i mål, rundet til fem minutter. Før første hull er ferdig regnes 20 min per bar, deretter lagets egen fart. Ingenting for ferdige lag. Merkene glir inn, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const now = Date.now();
  const seed = (gid, tm) => put("games/" + gid, { meta: { name: "Julebordgolf", createdAt: now, holes, mode: "teams", status: "live", startedAt: now - 3600e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, ...tm }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 1 } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 0 }, c: { name: "X", tid: "t2", team: "Skumtoppene", scores: { 0: 3 }, joinedAt: 0 } } });
  const b = await chromium.launch(), errs = [];
  const look = async (gid, rm) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm, timezoneId: "Europe/Oslo" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.evaluate(() => { view.tab = "route"; rerender(); }); await wait(1500);
    const r = await p.evaluate(() => { const lv = [...document.querySelectorAll(".path .lvl")];
      const tags = lv.map(l => l.querySelector(".etatag")?.textContent || ""), end = document.querySelector(".etaend"), note = document.querySelector(".etanote")?.textContent || "";
      const er = end?.getBoundingClientRect(), wrap = document.querySelector(".pathwrap")?.getBoundingClientRect();
      const fmt = t => new Date(t).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" });
      return { tags, end: end?.textContent || "", note, inside: !end || (er.right <= wrap.right && er.left >= wrap.left), aria: lv.map(l => l.querySelector(".node").getAttribute("aria-label")), anim: document.querySelector(".etatag") ? getComputedStyle(document.querySelector(".etatag")).animationName : "", fmt: [1, 2, 3, 4].map(k => fmt(0)) }; });
    const fmtAt = await p.evaluate(ts => ts.map(t => new Date(Math.round(t / 300000) * 300000).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" }).replace(":", ".")), [0]);
    r.hm = async ts => p.evaluate(ts => ts.map(t => new Date(Math.round(t / 300000) * 300000).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" })), ts);
    r.ctx = ctx; return r; };
  const strip = s => s.replace(/[.:]/g, ":");
  // On hole 2 for 5 minutes, no finished hole times: 20 min a bar.
  await seed("rkaa", { hole: 1, holeAt: now - 5 * 60000 });
  let r = await look("rkaa", "no-preference");
  let want = await r.hm([now - 5 * 60000 + 20 * 60000, now - 5 * 60000 + 40 * 60000, now - 5 * 60000 + 60 * 60000]);
  check(!r.tags[0] && !r.tags[1], "ingen klokke på hull du har spilt eller står på");
  check(strip(r.tags[2]) === "ca " + strip(want[0]).replace(/^/, "").trim() || strip(r.tags[2]).endsWith(strip(want[0])), `Kniven: «${r.tags[2]}» (ventet ${want[0]})`);
  check(strip(r.tags[3]).endsWith(strip(want[1])), `Lorry: «${r.tags[3]}» (ventet ${want[1]})`);
  check(strip(r.end).endsWith(strip(want[2])) && /^I mål ca\./.test(r.end), `mål: «${r.end}»`);
  check(/20 min per bar/.test(r.note) && /mer presise/.test(r.note), `forklaring: «${r.note}»`);
  check(r.inside, "«I mål»-merket står innenfor kartet");
  check(/dere er der ca\./.test(r.aria[2]) && !/dere er der/.test(r.aria[0]), "skjermleser hører klokka på barene som er igjen");
  check(r.anim === "etain", `merket glir inn (${r.anim})`);
  await r.ctx.close();
  // Own pace: 30 min on hole 1.
  await seed("rkbb", { hole: 1, holeAt: now - 10 * 60000, times: { 0: 30 * 60000 } });
  r = await look("rkbb", "reduce");
  want = await r.hm([now - 10 * 60000 + 30 * 60000, now - 10 * 60000 + 90 * 60000]);
  check(strip(r.tags[2]).endsWith(strip(want[0])) && strip(r.end).endsWith(strip(want[1])), `egen fart 30 min: Kniven «${r.tags[2]}», mål «${r.end}» (ventet ${want.join(", ")})`);
  check(/farten deres så langt, ca\. 30 min per bar/.test(r.note), `forklaring med egen fart: «${r.note}»`);
  check(r.anim === "none", `redusert bevegelse: står stille (${r.anim})`);
  await r.ctx.close();
  // A finished team gets no clock.
  await seed("rkcc", { hole: 4, done: true });
  r = await look("rkcc", "reduce");
  check(!r.tags.some(Boolean) && !r.end && !r.note, "ferdig lag: ingen klokke");
  await r.ctx.close();
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
