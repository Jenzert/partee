// VoiceOver på «Vårt lag» og i dommerfanen: plasslinja er en hel setning, «E» leses som «på par», hullprikkene sier hvilke som er ført og hvor man står, kartlenken sier hvilken bar.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Lorry", 3]].map(([name, par]) => ({ name, drink: "Pils", par, ...(name === "Boca" ? { challenge: "Drikk med venstre hånd" } : {}) }));
  const teams = {}, players = {}; ["Bogeybanden", "Skumtoppene"].forEach((name, k) => { teams["t" + (k + 1)] = { name, emoji: ["🐸", "🦊"][k], joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "A" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
  await put("games/skjlag", { meta: { name: "Fredag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players });
  await put("games/skjref", { meta: { name: "Runden", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), host: "refdev", current: 0 }, players: { p0: { name: "Jens", team: "Bogey", scores: { 0: 2 }, joinedAt: 0 }, p1: { name: "Kari", team: "Skum", scores: { 0: 3 }, joinedAt: 1 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, init) => { const ctx = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(init); const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(2500); return p; };
  const p = await open("skjlag", () => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.skjlag", '"t1"'); });
  let snap = await p.locator("main").first().ariaSnapshot();
  check(/button "Delt ledelse! 1 på samme bar\. Laget står på par\. Åpner tavla\."/.test(snap), "plasslinja leses som hele setninger");
  check(/Skumtoppene[\s\S]{0,40}snitt på par/.test(snap), "de andre lagenes snitt leses som «på par»");
  check(/0 utfordringer/.test(snap) && !/utfordr\. /.test(snap), "«utfordr.» leses som hele ordet");
  check(/link "Vis Boca på kartet"/.test(snap), "kartlenken sier hvilken bar");
  check(/button "Hull 1, ført"/.test(snap), "ført hull sier fra");
  const vis = await p.evaluate(() => ({ t: document.querySelector(".tnight").innerText.replace(/\s+/g, " "), it: getComputedStyle(document.querySelector(".tnight i")).fontStyle, cur: document.querySelector("#rdots [aria-current=step]")?.textContent }));
  check(vis.it === "normal", "den synlige forkortelsen er ikke kursiv");
  check(vis.cur === "2", "hullet som vises er markert som gjeldende");
  const r = await open("skjref", () => { localStorage.setItem("pubgolf.dev", '"refdev"'); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); });
  for (let k = 0; k < 8 && !(await r.$("#refnext") && !(await r.$("#sheetbg"))); k++) { const g = r.locator("#teego"); if (await g.count()) await g.click().catch(() => {}); await wait(600); }
  snap = await r.locator("main").first().ariaSnapshot();
  check(/link "Vis Tilt på kartet"/.test(snap), "dommerfanen: kartlenken sier hvilken bar");
  check(/button "Hull 1, ført"/.test(snap) && /button "Hull 2"/.test(snap), "dommerfanen: hullprikkene sier hva som er ført");
  check(/button "Én slurk mer for Jens"/.test(snap) && /button "Straff for Kari"/.test(snap), "dommerknappene har navn");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
