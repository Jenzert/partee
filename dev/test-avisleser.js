// Klubbavisa med VoiceOver og stor tekst (320×568): avisa har en overskrift, sakene er en liste uten emoji-navn, og teksten får bredden.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Schouskjelleren Mikrobryggeri", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const feed = {}; [["Bogeybanden er ferdige på Schouskjelleren Mikrobryggeri", "🐸", "t1"], ["Skumtoppene med veldig langt navn tok en birdie på Boca!", "🦊", "t2"], ["Ola klarte utfordringen", "★", "t1"]]
    .forEach(([text, emo, team], k) => feed["f00" + k] = { at: Date.now() - (10 - k) * 60e3, text, emo, team });
  await put("games/avisles", { meta: { name: "Avis", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "Skumtoppene med veldig langt navn", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } }, feed });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.avisles", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-avisles"); await wait(1500);
    await p.click('[data-tab="board"]'); await wait(800);
    const r = await p.evaluate(() => { const f = document.querySelector(".feed"), W = innerWidth, it = [...f.querySelectorAll(".fitem")];
      const out = [...f.querySelectorAll("*")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).length;
      const share = Math.min(...it.map(x => { const g = x.querySelector(".grow") || x.children[1]; return g.getBoundingClientRect().width / x.getBoundingClientRect().width; }));
      return { out, share }; });
    check(!r.out, `${z} %: ingenting i avisa går ut til siden`);
    check(r.share >= .55, `${z} %: teksten i sakene får mer enn halve bredden (${Math.round(r.share * 100)} %)`);
    if (z === 100) { const snap = await p.locator(".feed").ariaSnapshot();
      check(/heading "Partee Tidende ?, lørdag 12\. desember|heading "Partee Tidende ?, \w+dag/.test(snap) || /heading "Partee Tidende/.test(snap), "avisa har en overskrift VoiceOver kan hoppe til");
      check(/list "Nyheter, nyeste først"/.test(snap) && (snap.match(/listitem/g) || []).length === 3, "sakene leses som en liste med tre saker");
      check(!/🐸|🦊|★/.test(snap), "emoji foran sakene leses ikke opp"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
