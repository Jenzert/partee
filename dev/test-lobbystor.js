// Lobbyen med store tekststørrelser og VoiceOver: lagnavnet deles ikke midt i ordet, vertlinja får plass, og klar-måleren og veilenken sier hva de er.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  await put("games/lobstr", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 2 } }, players: { p1: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 } } });
  const b = await chromium.launch(), errs = [];
  for (const w of [320, 375]) for (const z of [100, 150]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.lobstr", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-lobstr"); await wait(2000);
    await p.addStyleTag({ content: `html{font-size:${z}%!important}` }); await wait(300);
    const r = await p.evaluate(() => { const s = document.querySelector(".mycard .teamhead strong"), c = s.closest(".mycard").getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(s); const t = rg.getBoundingClientRect();
      const hl = document.querySelector(".hostline span:nth-child(2)"), hb = hl.getBoundingClientRect();
      const hl2 = document.querySelector(".hostline .hl2"); return { oneRow: !hl2 || hl2.getBoundingClientRect().top < hb.bottom - 4, fs: parseFloat(getComputedStyle(s).fontSize), right: t.right, card: c.right, lines: Math.round(t.height / parseFloat(getComputedStyle(s).lineHeight)), hostW: hb.width, sw: document.documentElement.scrollWidth }; });
    const base = w <= 370 ? 20.8 : 24;
    check(r.lines === 1 && r.right <= r.card - 4, `${w} px, ${z} %: «Bogeybanden» står på én linje inne i kortet`);
    if (z === 100) check(Math.abs(r.fs - base) < .5, `${w} px: lagnavnet har samme størrelse som før med vanlig tekst (${r.fs}px)`);
    check(r.hostW >= 110 && (z > 100 || w <= 370 || r.oneRow), `${w} px, ${z} %: «Den som laget runden» får plass (${Math.round(r.hostW)} px)`);
    check(r.sw <= w, `${w} px, ${z} %: ingen sidelengs rulling`);
    if (w === 375 && z === 100) { const snap = await p.locator("main").first().ariaSnapshot();
      check(/link "Finn veien til Tilt"/.test(snap), "veilenken sier hvilken bar");
      check(await p.evaluate(() => document.querySelector(".readymeter")?.getAttribute("aria-valuetext")) === "1 av 2 lag er klare", "klar-måleren leses som «1 av 2 lag er klare»"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
