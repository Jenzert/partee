// Seeds games straight into the mock database and screenshots key screens at several phone widths.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", OUT = __dirname + "/shots/";
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const holes = [["Schouskjelleren", "Husets IPA", 3], ["Café Sara", "Pils 0,5", 3], ["Bar Boca", "Margarita", 2], ["Tilt", "Pils 0,4", 2], ["Bortenfor", "Shot", 1]]
  .map(([name, drink, par], i) => ({ name, drink, par, challenge: { type: i % 2 ? "vei" : "bar", text: ["Bestill drikken på et annet språk enn norsk.", "Gå til neste bar i gåsegang.", "Hele laget skåler med en skål som rimer.", "Syng refrenget på en norsk klassiker i kor på veien.", "Hold en seierstale på 20 sekunder før første slurk."][i] } }));
const meta = (status) => ({ name: "Fredagsgolf på Løkka", area: "Grünerløkka", price: "blandet", holes, current: 0, createdAt: Date.now(), mode: "teams", status, host: "hostdev1", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "" }, { title: "Beste lagbilde", bonus: 2, winner: "" }] });
const W = process.argv.slice(2).map(Number);
(async () => {
  await put("games/lobbyx/meta", meta("lobby"));
  await put("games/livexx/meta", meta("live"));
  const teams = { t1: ["Bogeybanden", "🐸", 2, ["Jens", "Ola"]], t2: ["Skumtoppene med veldig langt navn", "🦊", 1, ["Kari", "Per", "Lise", "Ingrid-Marie"]], t3: ["Hole in Wine", "🐝", 3, ["Mia"]] };
  for (const g of ["lobbyx", "livexx"]) for (const [tid, [name, emoji, hole, ps]] of Object.entries(teams)) {
    await put(`games/${g}/teams/${tid}`, { name, emoji, joinedAt: Date.now(), ready: tid !== "t3", hole: g === "lobbyx" ? 0 : hole, done: false, ...(g === "livexx" ? { holeAt: Date.now() - (tid === "t2" ? 47 : 12) * 60000, times: Object.fromEntries(Array.from({ length: hole }, (_, h) => [h, (14 + h * 9 + tid.length * 0 + (tid === "t3" ? 20 : tid === "t1" ? -6 : 0)) * 60000])) } : {}) });
    for (const [k, n] of ps.entries()) { const sc = {}; if (g === "livexx") for (let h = 0; h < hole; h++) sc[h] = Math.max(1, holes[h].par + ((k + h) % 3) - 1); await put(`games/${g}/players/${tid}p${k}`, { name: n, tid, team: name, scores: sc, joinedAt: Date.now() + k }); }
  }
  await put("games/livexx/feed/a1", { at: Date.now() - 60000, text: "Kari fikk birdie på hull 1!", emo: "🐦" });
  await put("games/livexx/feed/a2", { at: Date.now() - 20000, text: "Søl! Ola får +1 på hull 2", emo: "💦" });
  const b = await chromium.launch();
  for (const w of W) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: +(process.env.DPR || 1), isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { if (location.protocol === "about:") return; localStorage.setItem("pubgolf.dev", '"hostdev1"'); localStorage.setItem("pubgolf.team.livexx", '"t2"'); localStorage.setItem("pubgolf.team.lobbyx", '"t2"'); localStorage.setItem("pubgolf.cer.livexx", "true"); });
    const p = await ctx.newPage();
    p.on("pageerror", e => console.log("ERR", e.message));
    for (const [n, url, tab] of [["home", SITE], ["lobby", SITE + "#g-lobbyx"], ["team", SITE + "#g-livexx"], ["board", SITE + "#g-livexx", "board"], ["route", SITE + "#g-livexx", "route"]]) {
      await p.goto("about:blank"); await p.goto(url); await p.waitForTimeout(900);
      if (tab) { await p.click(`[data-tab=${tab}]`); await p.waitForTimeout(700); }
      const ov = await p.evaluate(() => { const bad = []; document.querySelectorAll("main *").forEach(e => { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 0.5 && r.width) bad.push((e.className || e.tagName) + ":" + Math.round(r.right)); }); return { iw: innerWidth, bad: bad.slice(0, 5) }; });
      if (ov.iw !== w || ov.bad.length) console.log("OVERFLOW", w, n, JSON.stringify(ov));
      await p.screenshot({ path: `${OUT}w${w}-${n}.png` });
    }
    await ctx.close();
  }
  await b.close(); console.log("done");
})();
