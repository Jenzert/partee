// Julemodus med ferskt blikk: nedtellingen har snø og rød kant (men ikke uten jul), lobbyen, tavla og delebildet
// viser «Beste lagbilde» og «Beste julegenser», og ingenting renner over på 360 px.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const J = ["team1.jpg", "team2.jpg", "team1.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Gløgg med brennevin", par: 3 }));
const seed = (gid, jul, status) => { const teams = {}, players = {}; [["Nissebanden", "🎅"], ["Reinsdyrene", "🦌"], ["Pepperkakene", "🍪"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: status === "done" ? 2 : 0, done: status === "done", photo: J[k] }; players["p" + k] = { name: ["Jens", "Kari", "Mia"][k], tid: "t" + (k + 1), team: name, scores: status === "done" ? { 0: 3, 1: 2 + k, 2: 3 } : {}, joinedAt: 1 }; });
  return put("games/" + gid, { meta: { name: "Julepubgolf", jul, createdAt: Date.now(), holes, mode: "teams", status, startedAt: Date.now() - 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: status === "done" ? "t2" : "" }, { title: "Beste julegenser", bonus: 1, winner: status === "done" ? "t3" : "" }] }, teams, players }); };
(async () => {
  const b = await chromium.launch(), W = +(process.env.VW || 360);
  for (const jul of [true, false]) {
    await seed("jvlob", jul, "lobby");
    const ctx = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.jvlob", '"t1"'); localStorage.setItem("pubgolf.team.jvdone", '"t1"'); localStorage.setItem("pubgolf.cer.jvdone", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); });
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-jvlob"); await wait(1800);
    const lob = await p.evaluate(() => ({ jul: document.body.classList.contains("jul"), aw: /beste lagbilde/i.test(document.body.innerText), over: document.documentElement.scrollWidth > innerWidth }));
    if (jul) ok(lob.jul && lob.aw, "lobbyen er i julemodus og nevner «Beste lagbilde»");
    ok(!lob.over, `lobbyen renner ikke over (${jul ? "jul" : "vanlig"})`);
    await p.evaluate(() => countdown()); await wait(150); await p.locator(".countdown").click({ force: true }); await wait(400);
    const cd = await p.evaluate(() => { const c = document.querySelector(".countdown"), go = c?.querySelector("span.go"); return { snow: getComputedStyle(c, "::before").backgroundImage, ring: go ? getComputedStyle(go).boxShadow : "", txt: c?.innerText || "" }; });
    if (jul) { ok(/radial-gradient/.test(cd.snow), "nedtellingen har snø i julemodus"); ok(/200, 49, 47/.test(cd.ring), "TEE OFF-skiltet har rød kant i julemodus"); ok(/Tilt/.test(cd.txt), "nedtellingen sier fortsatt hvor første hull er"); }
    else { ok(!/radial-gradient/.test(cd.snow), "ingen snø i nedtellingen uten jul"); ok(!/200, 49, 47/.test(cd.ring), "TEE OFF-skiltet er gull uten jul"); }
    await p.evaluate(() => document.querySelector(".countdown")?.remove());
    if (jul) {
      await seed("jvdone", true, "done"); await p.goto("http://localhost:8080/#g-jvdone"); await p.reload(); await wait(2000);
      await p.click('[data-tab="board"]').catch(() => {}); await wait(1000);
      const bd = await p.evaluate(() => ({ pic: !!document.querySelector("#wpic"), t: document.body.innerText, over: document.documentElement.scrollWidth > innerWidth }));
      ok(bd.pic && /Beste lagbilde/.test(bd.t) && /Beste julegenser/.test(bd.t), "tavla viser både «Beste lagbilde» og «Beste julegenser»");
      ok(!bd.over, "tavla renner ikke over i julemodus");
      const fill = await p.evaluate(async () => { const out = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { out.push(String(t)); return o.call(this, t, ...a); }; await resultCanvas(data.G); CanvasRenderingContext2D.prototype.fillText = o; return out.join(" | "); });
      ok(/J ?\| ?U ?\| ?L ?\| ?E ?\| ?M ?\| ?E ?\| ?S ?\| ?T ?\| ?E ?\| ?R|JULEMESTER/i.test(fill) && /Beste lagbilde/.test(fill) && /Beste julegenser/.test(fill), "delebildet har julemester og begge kåringene");
    }
    await ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
