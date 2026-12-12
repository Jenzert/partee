// Lobbyen med få lag: et stiplet «ledig plass»-kort under lagene inviterer flere lag og deler lenken, og klar-måleren viser et tomt felt når bare ett lag er med. Pusten stopper med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const meta = { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "hostdev" };
  const T = [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Birdiebrødrene", "🐦"], ["Pilsprinsene", "👑"]];
  const mk = n => { const teams = {}, players = {}; for (let i = 0; i < n; i++) { teams["t" + (i + 1)] = { name: T[i][0], emoji: T[i][1], hole: 0, joinedAt: i + 1, ready: !i }; players["p" + i] = { name: "Spiller" + i, tid: "t" + (i + 1), team: T[i][0], scores: {}, joinedAt: i + 1 }; } return { meta, teams, players }; };
  await put("games/ledone", mk(1)); await put("games/ledfour", mk(4));
  const b = await chromium.launch(), errs = [];
  for (const [g, n] of [["ledone", 1], ["ledfour", 4]]) for (const who of ["host", "guest"]) for (const rm of ["no-preference", "reduce"]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, who]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); localStorage.setItem("pubgolf.dev", who === "host" ? '"hostdev"' : '"guestdev"');
      window.__shared = []; Object.defineProperty(navigator, "share", { value: d => { window.__shared.push(d); return Promise.resolve(); }, configurable: true }); }, [g, who]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + g); await wait(2200);
    const tag = `${n} lag, ${who === "host" ? "vert" : "gjest"}, ${rm === "reduce" ? "rolig" : "bevegelse"}`;
    const r = await p.evaluate(() => { const s = document.querySelector("#seatshare"), last = [...document.querySelectorAll(".lteams .lteam")].pop();
      return s && { below: s.getBoundingClientRect().top >= last.getBoundingClientRect().bottom, lone: s.classList.contains("lone"), text: s.textContent, anim: getComputedStyle(s.querySelector(".seatbadge")).animationName,
        seg: !!document.querySelector(".readymeter i.seatseg"), segAnim: getComputedStyle(document.querySelector(".readymeter i.seatseg") || document.body).animationName,
        vmax: document.querySelector(".readymeter")?.getAttribute("aria-valuemax"), sw: document.documentElement.scrollWidth }; });
    check(r && r.below, `${tag}: ledig plass-kortet står under lagene`);
    if (!r) { await ctx.close(); continue; }
    check(r.text.includes(`Medlem nr. 0${n + 1}`), `${tag}: kortet viser neste medlemsnummer`);
    check(n === 1 ? r.lone && /Plass til flere lag/.test(r.text) : !r.lone && /Ledig plass/.test(r.text), `${tag}: riktig tekst for ${n} lag`);
    check(r.seg === (n === 1), `${tag}: klar-måleren har ${n === 1 ? "et" : "ikke noe"} tomt felt`);
    check(r.vmax === String(n), `${tag}: klar-måleren teller fortsatt bare ekte lag`);
    if (n === 1) check(rm === "reduce" ? r.anim === "none" && r.segAnim === "none" : r.anim === "seatbreathe" && r.segAnim === "seatbreathe", `${tag}: pusten ${rm === "reduce" ? "står stille" : "går"}`);
    else check(r.anim === "none", `${tag}: pusten er bare med når det er ett lag`);
    check(r.sw <= 375, `${tag}: ingen sidelengs rulling`);
    if (rm === "reduce" && who === "guest") {
      const snap = await p.locator("main").first().ariaSnapshot();
      const bl = (snap.match(/button "(Plass til flere lag|Ledig plass)[^"]*"/) || [""])[0]; check(bl && !/Medlem/i.test(bl), `${tag}: knappen leses med tittelen, uten medlemsnummeret`);
      await p.click("#seatshare"); await wait(300);
      const sh = await p.evaluate(() => window.__shared);
      check(sh.length === 1 && /LED(ONE|FOUR)/.test(sh[0].text), `${tag}: trykk deler invitasjonen`);
    }
    await ctx.close();
  }
  // Stor tekst på smal skjerm
  for (const z of [150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.ledone", '"t1"'); localStorage.setItem("pubgolf.dev", '"guestdev"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-ledone"); await wait(2200);
    const r = await p.evaluate(() => { const s = document.querySelector("#seatshare"), c = s.getBoundingClientRect(); const kids = [...s.querySelectorAll(".seatbadge,.grow,.seatgo,b,small")].map(e => e.getBoundingClientRect());
      return { inside: kids.every(k => k.left >= c.left - 1 && k.right <= c.right + 1), sw: document.documentElement.scrollWidth }; });
    check(r.inside && r.sw <= 320, `320 px, ${z} %: alt i ledig plass-kortet holder seg inne`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
