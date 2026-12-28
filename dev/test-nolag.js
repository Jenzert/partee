// A referee night where nobody is on a team (v438): no «Uten lag», no award section, no false award winners in the result.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 3]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål." } }));
  const pl = {}; ["Jens", "Ola", "Kari", "Mia"].forEach((n, i) => pl["p" + i] = { name: n, tid: "", team: "", scores: { 0: 3 - i % 2, 1: 2 + (i % 3 ? 1 : 0), 2: 3 }, pen: {}, ch: {}, joinedAt: i });
  const b = await chromium.launch();
  for (const st of ["live", "done"]) {
    await put("games/nolagx", { meta: { name: "Solokveld", area: "Løkka", createdAt: Date.now(), holes, mode: "ref", status: st, startedAt: Date.now() - 3600e3, current: st === "live" ? 1 : 2, host: "hostdev1", awards: [{ title: "Beste bilde", bonus: 2 }, { title: "Beste skål", bonus: 1, winner: "p1" }] }, players: pl });
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); localStorage.setItem("pubgolf.cer.nolagx", "true"); });
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-nolagx"); await p.waitForTimeout(1500);
    const tabs = await p.$$eval("[data-tab]", e => e.map(x => x.dataset.tab)), bad = [];
    let award = false;
    for (const t of tabs) {
      await p.click(`[data-tab="${t}"]`); await p.waitForTimeout(800);
      const txt = await p.evaluate(() => document.querySelector("#app").innerText + " " + (document.querySelector("#cta")?.innerText || ""));
      { const m = (txt.match(/[^\n]*(Uten lag|Spillerne)[^\n]*/g) || []).filter(l => l.trim() !== "Spillerne"); // the tab label is fine
      if (m.length) bad.push(t + ": " + m.slice(0, 3).join(" / ")); }
      if (await p.$(".awards, [data-award]")) award = true;
      if (st === "live" && t === "ref") check(/Alle klarte den/.test(txt) && !/Hele laget klarte/.test(txt), "live: dommerfanen sier «Alle klarte den»");
    }
    check(!bad.length, `${st}: ingen «Uten lag»/«Spillerne» i fanene${bad.length ? " (" + bad.join(", ") + ")" : ""}`);
    check(!award, `${st}: ingen kåringsseksjon uten lag`);
    if (st === "done") {
      const txt = await p.evaluate(() => resultText(data.G));
      check(!/Kåringer:|Uten lag|Spillerne/.test(txt), "resultText har ingen falske kåringsvinnere");
      const fill = await p.evaluate(async () => { const out = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { out.push(String(s)); return o.call(this, s, ...a); }; await resultCanvas(data.G); CanvasRenderingContext2D.prototype.fillText = o; return out.join(" | "); });
      check(!/Uten lag|Spillerne/.test(fill), "resultatbildet nevner ikke «Uten lag»");
    }
    check(!errs.length, `${st}: ingen feil på siden${errs.length ? " (" + errs[0] + ")" : ""}`);
    await ctx.close();
  }
  // Five players, two share bronze: both are revealed together, and the last one gets the spoon (v440).
  {
    const pl = {}; ["Jens", "Ola", "Kari", "Mia", "Per"].forEach((n, i) => pl["p" + i] = { name: n, tid: "", team: "", scores: { 0: 2 + i % 3, 1: 2 + i % 2, 2: 2 + i }, pen: {}, ch: {}, joinedAt: i });
    await put("games/nolagc", { meta: { name: "Solokveld", createdAt: Date.now(), holes, mode: "ref", status: "done", startedAt: Date.now() - 3600e3, current: 2, host: "hostdev1", awards: [] }, players: pl });
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); });
    const p = await ctx.newPage(), seen = new Set(); await p.goto("http://localhost:8080/#g-nolagc");
    for (let k = 0; k < 34; k++) { await p.waitForTimeout(400); const t = await p.evaluate(() => document.querySelector(".ceremony")?.innerText.replace(/\s+/g, " ") || ""); seen.add(t); }
    const all = [...seen].join(" | ");
    check(/TRESKJEEN[^|]*Per/i.test(all), "seremoni uten lag: Per får treskjeen");
    check(/DELT 3\. PLASS[^|]*Kari og Mia/.test(all), "seremoni uten lag: delt bronse vises samlet");
    check(/VINNER[^|]*Jens/i.test(all), "seremoni uten lag: Jens vinner");
    await ctx.close();
  }
  // 320 px, eight players, three share the win (v451): the group name is whole, the tee sheet and the ceremony name who shares the lead.
  {
    const names = ["Jens", "Ola", "Kari", "Per", "Ingrid", "Lise", "Mia", "Sigurd"], pl = {};
    names.forEach((n, i) => pl["p" + i] = { name: n, tid: "", team: "", scores: { 0: [3, 4, 5][i % 3] }, pen: {}, ch: {}, joinedAt: i });
    await put("games/nolagt", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes: holes.slice(0, 2), mode: "ref", status: "live", startedAt: Date.now(), current: 0, host: "hostdev1", awards: [] }, players: pl });
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); });
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-nolagt"); await p.waitForTimeout(1400);
    const cut = await p.$eval(".refteam .teamhead strong", e => e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2);
    check(!cut, "320 px: gruppenavnet i dommervisningen kuttes ikke");
    await p.click("#refnext");
    for (let k = 0; k < 16 && !(await p.evaluate(() => /ledelsen|leder/.test(document.getElementById("sheetbg")?.innerText || ""))); k++) await p.waitForTimeout(250);
    { const st = await p.evaluate(() => document.getElementById("sheetbg")?.innerText.replace(/\s+/g, " ") || ""); if (!/(Jens|Per|Mia), (Jens|Per|Mia) og/.test(st)) console.log("   ", st.slice(0, 260)); check(/(Jens|Per|Mia), (Jens|Per|Mia) og (Jens|Per|Mia) deler ledelsen/.test(st), "neste tee: «Jens, Per og Mia deler ledelsen»"); }
    await ctx.close();
    for (const id of Object.keys(pl)) pl[id].scores = { 0: [3, 4, 5][+id.slice(1) % 3], 1: 3 };
    await put("games/nolagt", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes: holes.slice(0, 2), mode: "ref", status: "done", startedAt: Date.now(), current: 1, host: "hostdev1", awards: [] }, players: pl });
    const c2 = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true });
    await c2.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await c2.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); });
    const q = await c2.newPage(); await q.goto("http://localhost:8080/#g-nolagt"); await q.waitForTimeout(1200); await q.click(".ceremony").catch(() => {}); await q.waitForTimeout(900);
    check(/Delt seier!.*(Jens|Per|Mia).*og/.test(await q.evaluate(() => document.querySelector(".ceremony")?.innerText.replace(/\s+/g, " ") || "")), "delt seier sier hvem som deler den");
    await c2.close();
  }
  // Shared wins on the board and in the result image (v452): names joined as «Jens, Per og Mia», never «&» or «og … og».
  for (const gid of ["tieref", "tieteam"]) {
    const hs = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
    if (gid === "tieref") { const pl = {}; ["Jens", "Ola", "Kari", "Per", "Ingrid", "Lise", "Mia", "Sigurd"].forEach((n, i) => pl["p" + i] = { name: n, tid: "", team: "", scores: { 0: [3, 4, 5][i % 3], 1: 2 }, joinedAt: i }); await put("games/tieref", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes: hs, mode: "ref", status: "done", startedAt: Date.now(), current: 1, host: "hostdev1", awards: [] }, players: pl }); }
    else { const T = { t1: ["Bogeybanden", "🐸", [3, 2]], t2: ["Skumtoppene", "🦊", [3, 2]], t3: ["Hole in Wine", "🐝", [4, 3]] }, teams = {}, players = {}; for (const [tid, [name, emoji, sc]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 2, done: true }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { 0: sc[0], 1: sc[1] }, joinedAt: 1 }; } await put("games/tieteam", { meta: { name: "Lagkveld", createdAt: Date.now(), holes: hs, mode: "teams", status: "done", startedAt: Date.now(), current: 1, host: "hostdev1", awards: [] }, teams, players }); }
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); localStorage.setItem("pubgolf.cer." + g, "true"); }, gid);
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(1300); await p.click('[data-tab="board"]').catch(() => {}); await p.waitForTimeout(700);
    const want = gid === "tieref" ? /Jens, Per og Mia deler seieren/ : /Bogeybanden og Skumtoppene deler seieren/;
    check(want.test(await p.textContent("#app")), `${gid}: tavla sier hvem som deler seieren`);
    const fill = await p.evaluate(async () => { const out = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { out.push(String(t)); return o.call(this, t, ...a); }; await resultCanvas(data.G); CanvasRenderingContext2D.prototype.fillText = o; return out.filter(t => t.length > 2).join(" | "); });
    check(!/ & |\bog \S+ og /.test(fill), `${gid}: resultatbildet lister navn som «A, B og C»`);
    await ctx.close();
  }
  await b.close();
})();
