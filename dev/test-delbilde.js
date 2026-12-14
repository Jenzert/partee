// v576: et bilde i albumet kan deles: «Del bildet» åpner mobilens delemeny med selve bildet, eller lastes ned der det ikke finnes noen delemeny. Filnavnet sier runde og bar.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  const holes = ["Tilt", "Bar Boca"].map(name => ({ name, drink: "Pils", par: 3 }));
  await put("games/dbaa", { meta: { name: "Julebordgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "x" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 0, ready: true, hole: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true, hole: 1 } },
    players: { a: { name: "Kari", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 0 }, b: { name: "Per", tid: "t2", team: "Skumtoppene", scores: { 0: 3 }, joinedAt: 0 } },
    photos: { "t2~1": { img: J, at: Date.now() - 600e3, tid: "t2", hole: 1 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (rm, share) => { const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm, acceptDownloads: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(sh => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer.dbaa", "1"); localStorage.setItem("pubgolf.team.dbaa", '"t1"');
      if (sh) { window.__shared = null; navigator.canShare = d => !!(d && d.files && d.files.length); navigator.share = async d => { window.__shared = { n: d.files.length, name: d.files[0].name, type: d.files[0].type, size: d.files[0].size, text: d.text }; }; } }, share);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-dbaa"); await wait(1400);
    await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(900);
    const fig = p.locator("[data-pic]").first(); await fig.scrollIntoViewIfNeeded(); await fig.click(); await wait(800); return [ctx, p]; };
  let [ctx, p] = await open("no-preference", false);
  const btn = await p.evaluate(() => { const b = document.getElementById("picshare"); if (!b) return null; const r = b.getBoundingClientRect(); return { txt: b.textContent.replace(/\s+/g, " ").trim(), h: r.height, seen: r.bottom <= innerHeight && r.top >= 0 }; });
  check(btn && /Del bildet$/.test(btn.txt) && btn.h >= 44 && btn.seen, `«Del bildet» i arket (${btn?.txt}, ${btn?.h}px)`);
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }).catch(() => null), p.click("#picshare")]);
  await wait(400);
  check(dl && dl.suggestedFilename() === "partee-julebordgolf-bar-boca.jpg", `uten delemeny lastes bildet ned (${dl?.suggestedFilename()})`);
  const after = await p.evaluate(() => ({ txt: document.getElementById("picshare")?.textContent.replace(/\s+/g, " ").trim(), done: document.getElementById("picshare")?.classList.contains("done"), toast: !document.getElementById("toast").hidden ? document.getElementById("toast").textContent : "", anim: getComputedStyle(document.getElementById("picshare")).animationName }));
  check(after.done && /Lastet ned/.test(after.txt) && /nedlastingene/.test(after.toast), `knappen sier «${after.txt}» og meldingen «${after.toast.trim()}»`);
  check(after.anim === "psdone", `knappen spretter (${after.anim})`);
  await ctx.close();
  [ctx, p] = await open("reduce", true);
  await p.click("#picshare"); await wait(600);
  const sh = await p.evaluate(() => window.__shared);
  check(sh && sh.n === 1 && sh.name === "partee-julebordgolf-bar-boca.jpg" && /image\/jpeg/.test(sh.type) && sh.size > 1000 && sh.text === "🦊 Skumtoppene på Bar Boca", `med delemeny deles selve bildet (${JSON.stringify(sh)})`);
  await ctx.close();
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
