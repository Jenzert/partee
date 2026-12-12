// Kveldens album og bildearket med VoiceOver og stor tekst (320×568): tittelen går ikke ut av arket, bildet sier hvem som tok det, og pilene og søppelbøtta leses ikke opp.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs"), DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = f => "data:image/jpeg;base64," + fs.readFileSync(`${__dirname}/${f}`).toString("base64");
(async () => {
  const holes = [["Schouskjelleren Mikrobryggeri", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  await put("games/albles", { meta: { name: "Album", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "albdev" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "Skumtoppene med veldig langt navn", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } },
    photos: { "t1~0": { img: ph("team1.jpg"), tid: "t1", hole: 0, at: Date.now() - 600e3 }, "t2~0": { img: ph("team2.jpg"), tid: "t2", hole: 0, at: Date.now() - 300e3 } } });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"albdev"'); localStorage.setItem("pubgolf.team.albles", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-albles"); await wait(1500);
    await p.click('[data-tab="board"]'); await wait(700);
    await p.locator("[data-pic='1']").click(); await wait(700);
    const out = await p.evaluate(() => { const s = document.querySelector(".bsheet"), W = innerWidth; return [...s.querySelectorAll("*")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.tagName).slice(0, 3); });
    check(!out.length, `${z} %: tittelen og teksten i bildearket holder seg inne på skjermen ${out.join(" ")}`);
    if (z === 100) { const snap = await p.locator(".bsheet").ariaSnapshot();
      check(/img "Bilde fra Schouskjelleren Mikrobryggeri, tatt av Skumtoppene med veldig langt navn"/.test(snap), "bildet sier hvilken bar og hvilket lag");
      check(/button "Forrige bilde"/.test(snap) && /button "Neste bilde"/.test(snap), "bla-knappene heter «Forrige bilde» og «Neste bilde»");
      check(/button "Slett bildet"/.test(snap), "slett-knappen leses uten søppelbøtte-emoji");
      check(!/🦊|←|→|🗑/.test(snap), "ingen emoji eller piler leses opp i bildearket"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
