// Odd data in the database (no name, no drink, a title missing, junk where an object belongs) must never take a round down.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const holes = ["Schouskjelleren", "Café Sara", "Tilt"].map(name => ({ name, drink: "Pils 0,5", par: 3 }));
const base = mode => ({
  meta: { name: "Rare data", area: "Grünerløkka", createdAt: Date.now(), holes, mode, status: "live", startedAt: Date.now() - 300000, host: "weirddev", current: 1,
    awards: [{ title: "Beste lagbilde", bonus: 2 }, { bonus: 1 }, "x"] },
  teams: mode === "teams" ? { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, holeAt: Date.now() - 60000 }, t2: { hole: "x", ready: true }, t3: 7 } : {},
  players: { p1: { name: "Jens", tid: "t1", team: "Røde", scores: [3, 2] }, p2: { tid: "t1", team: 5, scores: "abc" }, p3: { name: "Spøkelse", tid: "nope", scores: [2] }, p4: "junk" },
  feed: { a: { at: "x" }, b: { text: "Hei", at: Date.now() }, c: 3 }, votes: { t1: "x", t2: { 0: "t1" } }, photos: { t2: 5 },
});
(async () => {
  const b = await chromium.launch();
  for (const [mode, tabs] of [["teams", ["team", "board", "route", "teams"]], ["ref", ["ref", "board", "route", "players"]]]) {
    const gid = "weird" + mode.slice(0, 1);
    const g = base(mode); g.meta.holes = [...holes, { par: "x" }, "junk"]; await put("games/" + gid, g);
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.team." + g, '"t1"'); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"weirddev"'); }, gid);
    const errors = []; const p = await ctx.newPage(); p.on("pageerror", e => errors.push(e.message));
    await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1500);
    for (const tab of tabs) {
      const ok = await p.click(`[data-tab="${tab}"]`, { timeout: 3000 }).then(() => true, () => false); await p.waitForTimeout(600);
      const txt = await p.evaluate(() => document.querySelector("#app").innerText);
      check(ok && !/undefined|NaN|\[object/.test(txt), `${mode}: ${tab} vises uten rare ord`);
    }
    if (mode === "ref") { // the referee's «Neste hull» with players missing arms itself and says so (v419: it threw before)
      await p.click('[data-tab="ref"]'); await p.waitForTimeout(400); await p.click("#refnext"); await p.waitForTimeout(400);
      check(/likevel/.test(await p.textContent("#refnext")), "ref: «Neste hull» med manglende spillere blir «Videre likevel»");
    }
    check(!errors.length, `${mode}: ingen feil på siden${errors.length ? " (" + errors[0] + ")" : ""}`);
    await ctx.close();
  }
  await b.close();
})();
