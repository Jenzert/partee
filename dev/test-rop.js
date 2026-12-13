// Klubbavisa: rop mellom lagene ser ut som rop. Lagnavnet står lite over, ordene i en snakkeboble som heller litt, annenhver vei. Skjermleser hører «Bogeybanden roper: Venter på dere». Vanlige nyheter er som før, og lange rop brytes inne i boblen.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const teams = {}, players = {}; [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
  const T0 = Date.now() - 3600e3, items = [
    ["🐦", "Jens fikk birdie på Tilt", null], ["🐢", "Bogeybanden: Venter på dere", "cheer"], ["🦊", "Skumtoppene tømte glassene på Tilt", null],
    ["🔥", "Skumtoppene: Vi er on fire", "cheer"], ["🍻", "Bogeybanden: Skål til alle! Og en ekstra lang hilsen til bartenderen på Boca som spanderte", "cheer"], ["📣", "Uten kolon her", "cheer"]];
  const feed = {}; items.forEach(([emo, text, kind], i) => feed["f" + i] = { at: T0 + i * 60e3, text, emo, dev: "x", ...(kind ? { kind } : {}) });
  await put("games/ropxx", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: T0, host: "x" }, teams, players, feed });
  const b = await chromium.launch(), errs = [];
  for (const [W, z] of [[375, 100], [320, 200]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.ropxx", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-ropxx"); await wait(1400);
    await p.click('[data-tab="board"]'); await wait(900); await p.evaluate(() => document.querySelector(".feed").scrollIntoView()); await wait(200);
    const r = await p.evaluate(() => [...document.querySelectorAll(".feed .fitem")].map(it => { const q = it.querySelector(".fshout"), w = it.querySelector(".fwho"), ib = it.getBoundingClientRect(), qb = q?.getBoundingClientRect();
      return { cheer: it.classList.contains("fcheer"), alt: it.classList.contains("alt"), who: w?.textContent || "", shout: q?.textContent || "", tr: q ? getComputedStyle(q).transform : "", text: it.querySelector(".grow").textContent, inside: !qb || (qb.right <= ib.right + 1 && qb.left >= ib.left - 1), wrap: qb ? qb.height > parseFloat(getComputedStyle(q).lineHeight) * 1.5 : false }; }));
    const tg = `${W} px, ${z} %`;
    const ch = r.filter(x => x.cheer);
    check(ch.length === 3, `${tg}: tre rop blir snakkebobler (${ch.length})`);
    check(ch.map(x => x.who).join("|") === "Bogeybanden|Skumtoppene|Bogeybanden" && /^Skål til alle!/.test(ch[0].shout), `${tg}: lagnavn over og ordene i boblen (${ch.map(x => x.who + ": " + x.shout.slice(0, 14)).join(" / ")})`);
    check(ch.some(x => x.alt) && ch.some(x => !x.alt) && new Set(ch.map(x => x.tr)).size === 2, `${tg}: boblene heller annenhver vei`);
    check(r.some(x => !x.cheer && x.text === "Uten kolon her"), `${tg}: et rop uten «Lag:» står som vanlig tekst`);
    check(r.filter(x => !x.cheer && /birdie|tømte/.test(x.text)).length === 2, `${tg}: vanlige nyheter er som før`);
    check(ch.every(x => x.inside) && ch[0].wrap, `${tg}: det lange ropet brytes inne i boblen`);
    check(await p.evaluate(() => document.documentElement.scrollWidth) <= W, `${tg}: ingen sidelengs rulling`);
    if (z === 100) { const snap = await p.locator(".feed .fitems").ariaSnapshot(); check(/Skumtoppene roper: Vi er on fire/.test(snap.replace(/\s+/g, " ")) || /Skumtoppene roper:.*Vi er on fire/.test(snap.replace(/\s+/g, " ")), "skjermleser hører «Skumtoppene roper: Vi er on fire»"); }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
