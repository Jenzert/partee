// Kveldstallene på hullet: «utfordringer» skrives helt ut der ruta har plass (375 px og bredere), forkortes på smale skjermer, og teksten går aldri ut av ruta.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  await put("games/kvtall", { meta: { name: "Tall", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } });
  const b = await chromium.launch(), errs = [];
  for (const [w, z, want] of [[320, 100, "utfordr."], [375, 100, "utfordringer"], [430, 100, "utfordringer"], [375, 200, "utfordr."]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.kvtall", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-kvtall"); await wait(1500);
    const r = await p.evaluate(() => { const l = document.querySelector(".tnight .tnl"); if (!l) return null; const s = l.parentElement, v = [...l.querySelectorAll("em")].filter(e => getComputedStyle(e).display !== "none");
      const vr = v[0]?.getBoundingClientRect(), sr = s.getBoundingClientRect(); return { txt: v.map(e => e.textContent).join("|"), inside: !!vr && vr.left >= sr.left - .5 && vr.right <= sr.right + .5, sr: document.querySelector(".tnight .sr-only")?.textContent }; });
    check(r && r.txt.toLowerCase() === want, `${w} px, ${z} %: viser «${want}» (${r?.txt})`);
    check(r && r.inside, `${w} px, ${z} %: ordet står inne i ruta`);
    if (w === 375 && z === 100) check(r?.sr === "utfordringer", "VoiceOver leser fortsatt hele ordet én gang");
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
