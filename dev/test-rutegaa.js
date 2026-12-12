// Rute-fanen: mens laget går, står en liten gåer på tuppen av fremdriftsstripa. Uten kartposisjoner viser «Neste» drikke og par i stedet for ingenting. Gåeren står stille med redusert bevegelse og er skjult for skjermleser.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const pos = [[59.9139, 10.7522], [59.9165, 10.7590], [59.9200, 10.7600], [59.9230, 10.7550]];
  const seed = (gid, geo, atBar) => put("games/" + gid, { meta: { name: "Fredag", createdAt: Date.now(), holes: [["Tilt", 3, "Pils"], ["Boca", 2, "Shot"], ["Sara", 2, "Cider"], ["Kniven", 3, "Pils"]].map(([name, par, drink], k) => Object.assign({ name, drink, par }, geo ? { lat: pos[k][0], lon: pos[k][1] } : {})), mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 2, joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ola", tid: "t1", scores: Object.assign({ 0: 3, 1: 2 }, atBar ? { 2: 2 } : {}), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, vw = 375, z = 100) => {
    const ctx = await b.newContext({ viewport: { width: vw, height: vw === 375 ? 812 : 568 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, z]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, [gid, z]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.locator("nav.tabs button", { hasText: "Rute" }).click(); await wait(900); return [ctx, p];
  };
  const st = p => p.evaluate(() => { const lb = document.querySelector(".leftbar"), w = lb?.querySelector(".lbwalker"), m = lb?.querySelector(".lbmeter i"), nx = lb?.querySelector(".lbnext");
    const r = w?.getBoundingClientRect(), L = lb?.getBoundingClientRect(), f = m?.getBoundingClientRect(), lab = lb?.querySelector(".lbtxt")?.getBoundingClientRect();
    return { walker: !!w, anim: w ? getComputedStyle(w).animationName : "", atTip: w ? Math.abs((r.left + r.width / 2) - f.right) < 6 : false, inside: w ? r.left >= L.left && r.right <= L.right && r.top >= lab.bottom - 2 : true, next: nx?.textContent.replace(/\s+/g, " ").trim() || "", sw: document.documentElement.scrollWidth }; });
  for (const rm of ["no-preference", "reduce"]) {
    const t = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("rgnone", false, false); let [ctx, p] = await open("rgnone", rm); let r = await st(p);
    check(r.walker && r.atTip, `${t}: på vei til neste bar står gåeren på tuppen av stripa`);
    check(r.inside, `${t}: gåeren holder seg inne i kortet og under overskriften`);
    check(rm === "reduce" ? r.anim === "none" : r.anim === "lbstep", `${t}: gåeren ${rm === "reduce" ? "står stille" : "går"}`);
    check(r.next === "Neste: Sara Cider · par 2", `${t}: uten kart viser «Neste» drikke og par («${r.next}»)`);
    if (rm === "reduce") { const snap = await p.locator(".leftbar").ariaSnapshot(); check(!/🚶/.test(snap), "skjermleser hører ikke gåeren"); }
    await ctx.close();
    await seed("rggeo", true, false); [ctx, p] = await open("rggeo", rm); r = await st(p);
    check(/^Neste: Sara 🚶 \d+ m · ca\. \d+ min$/.test(r.next) && !/par/.test(r.next), `${t}: med kart viser «Neste» gåavstand som før («${r.next}»)`);
    await ctx.close();
    await seed("rgbar", false, true); [ctx, p] = await open("rgbar", rm); r = await st(p);
    check(!r.walker, `${t}: på baren er det ingen gåer`);
    check(r.next === "Neste: Kniven Pils · par 3", `${t}: på baren viser «Neste» baren etter («${r.next}»)`);
    await ctx.close();
  }
  await seed("rgnone", false, false);
  for (const z of [150, 200]) { const [ctx, p] = await open("rgnone", "reduce", 320, z); const r = await st(p); check(r.walker && r.inside && r.sw <= 320, `320 px, ${z} %: gåeren og teksten holder seg inne`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
