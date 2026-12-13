// Siste hull sier fra på hullflisen: et gullbånd «Siste hull» som svinger inn første gang hullet vises. Skjermleser hører «Hull 3 av 3, siste hull». Ingen bånd på andre hull eller i en runde med ett hull. Båndet dekker ikke knappene under, heller ikke med stor tekst.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const H = n => [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].slice(0, n).map(([name, par]) => ({ name, drink: "Pils", par }));
  const seed = (gid, n, h, mode = "teams") => put("games/" + gid, mode === "teams" ? { meta: { name: "Fredag", createdAt: Date.now(), holes: H(n), mode, status: "live", startedAt: Date.now() - 3600e3, host: "x" },
      teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: h, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: h, joinedAt: 2 } },
      players: { p1: { name: "Ola", tid: "t1", scores: Object.fromEntries([...Array(h + 1).keys()].map(k => [k, 3])), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } }
    : { meta: { name: "Dommer", createdAt: Date.now(), holes: H(n), mode: "ref", status: "live", startedAt: Date.now() - 3600e3, host: "refdev", current: h }, players: { p0: { name: "Jens", team: "A", scores: {}, joinedAt: 1 }, p1: { name: "Ola", team: "B", scores: {}, joinedAt: 2 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, W = 375, z = 100, dev = "x") => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, z, dev]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(dev)); localStorage.setItem("pubgolf.team." + g, '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, [gid, z, dev]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1000); return [ctx, p]; };
  const st = p => p.evaluate(() => { const t = document.querySelector(".refhead .holeno"), r = t?.querySelector(".lastrib"), rb = r?.getBoundingClientRect();
    const hits = rb ? [...document.querySelectorAll(".refhead button, .refhead a, .refhead .chip")].filter(e => { const b = e.getBoundingClientRect(); return b.width && !(b.right <= rb.left || b.left >= rb.right || b.bottom <= rb.top || b.top >= rb.bottom); }).map(e => e.textContent.trim().slice(0, 16)) : [];
    return { label: t?.getAttribute("aria-label"), rib: r ? r.textContent : "", fresh: !!r?.classList.contains("fresh"), anim: r ? getComputedStyle(r).animationName : "", hits, inside: rb ? rb.left >= 0 && rb.right <= innerWidth : true }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("sistex", 3, 2); const [ctx, p] = await open("sistex", rm); let r = await st(p);
    check(r.rib === "Siste hull" && r.label === "Hull 3 av 3, siste hull", `${tg}: siste hull har båndet og leses «${r.label}»`);
    check(rm === "reduce" ? r.anim === "none" : r.fresh && r.anim === "ribswing", `${tg}: båndet ${rm === "reduce" ? "står stille" : "svinger inn"} (${r.anim})`);
    check(!r.hits.length && r.inside, `${tg}: båndet dekker ingen knapper ${r.hits.join(",")}`);
    await wait(1600); await p.evaluate(() => rerender()); r = await st(p);
    check(!r.fresh && r.rib === "Siste hull", `${tg}: svingen spilles ikke om igjen ved ny tegning`);
    await ctx.close();
  }
  await seed("forstx", 3, 0); { const [ctx, p] = await open("forstx", "reduce"); const r = await st(p); check(!r.rib && r.label === "Hull 1 av 3", "første hull har ikke bånd"); await ctx.close(); }
  await seed("enhull", 1, 0); { const [ctx, p] = await open("enhull", "reduce"); const r = await st(p); check(!r.rib, "en runde med ett hull har ikke bånd"); await ctx.close(); }
  await seed("sisteref", 3, 2, "ref"); { const [ctx, p] = await open("sisteref", "reduce", 375, 100, "refdev"); if (await p.$("#arrived")) { await p.click("#arrived"); await wait(400); } const r = await st(p); check(r.rib === "Siste hull", "dommeren ser også båndet på siste hull"); await ctx.close(); }
  for (const z of [150, 200]) { await seed("sistex", 3, 2); const [ctx, p] = await open("sistex", "reduce", 320, z); const r = await st(p); const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    check(r.rib && !r.hits.length && r.inside && sw <= 320, `320 px, ${z} %: båndet får plass uten å dekke knapper ${r.hits.join(",")}`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
