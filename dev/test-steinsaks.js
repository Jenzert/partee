// v586: a shared win in the prize-giving offers a friendly way to settle it: «Vil dere ha én vinner? Ta stein, saks, papir om pokalen.», hands taking turns.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const holes = ["Tilt", "Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, mode, sc) => fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Likt", createdAt: Date.now(), startedAt: Date.now() - 3600e3, holes, mode, status: "done", host: "hostdev", awards: [] },
    ...(mode === "teams" ? { teams: { t1: { name: "Røde", emoji: "🐙", hole: 2, done: true, joinedAt: 1 }, t2: { name: "Blå", emoji: "🐧", hole: 2, done: true, joinedAt: 2 } } } : {}),
    players: { a: { name: "Jens", ...(mode === "teams" ? { tid: "t1" } : { team: "Røde" }), scores: { 0: 3, 1: sc[0] }, joinedAt: 1 }, b: { name: "Ola", ...(mode === "teams" ? { tid: "t2" } : { team: "Blå" }), scores: { 0: 3, 1: sc[1] }, joinedAt: 2 } } }) });
  const b = await chromium.launch(), errs = [];
  const run = async (gid, rm) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid);
    for (let k = 0; k < 30 && !(await p.$("#cerclose")); k++) await wait(300);
    await wait(500);
    const r = await p.evaluate(() => { const t = document.querySelector(".ceremony .tiebreak"); if (!t) return { none: true, txt: document.querySelector(".ceremony")?.innerText || "" };
      const hs = [...t.querySelectorAll(".rps i")], r = t.getBoundingClientRect(), c = document.getElementById("cerclose").getBoundingClientRect();
      return { txt: t.textContent.replace(/\s+/g, " ").trim(), hidden: t.querySelector(".rps").getAttribute("aria-hidden"), anims: hs.map(h => getComputedStyle(h).animationName), vis: hs.map(h => +getComputedStyle(h).opacity), above: r.bottom <= c.top, inside: r.left >= 0 && r.right <= 375 }; });
    await ctx.close(); return r;
  };
  await seed("stsk1", "teams", [3, 3]);
  let r = await run("stsk1", "no-preference");
  check(!r.none && /Vil dere ha én vinner\? Ta stein, saks, papir om pokalen\./.test(r.txt), `delt seier mellom lag: forslaget står der («${r.txt}»)`);
  check(r.hidden === "true" && r.anims.every(a => a === "rpscycle") && r.above && r.inside, "hendene bytter på, er skjult for skjermleser, og linja står over «Se hele tavla»");
  await seed("stsk2", "teams", [3, 3]);
  r = await run("stsk2", "reduce");
  check(!r.none && r.anims.every(a => a === "none") && r.vis[0] === 1 && r.vis[1] === 0, "redusert bevegelse: én hånd står stille");
  await seed("stsk3", "ref", [3, 3]);
  r = await run("stsk3", "reduce");
  check(!r.none, "dommermodus med delt seier: forslaget står der også");
  await seed("stsk4", "teams", [2, 4]);
  r = await run("stsk4", "reduce");
  check(r.none && /\bvinner\b/i.test(r.txt), "én klar vinner: ingen stein, saks, papir");
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
