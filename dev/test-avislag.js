// v575: i Klubbavisa er lagnavnet først i en sak en knapp som åpner laget (samme ark som på Lagene). Rop beholder navnet som tekst, så skjermleseren fortsatt hører «X roper: …». Navn som bare begynner likt («Humlenes») blir ikke knapp, og saker uten lag har ingen.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const teams = {}, players = {};
  [["t1", "Bogeybanden", "🐸"], ["t2", "Skumtoppene", "🦊"], ["t3", "Humlene", "🐝"]].forEach(([id, name, emoji], k) => { teams[id] = { name, emoji, joinedAt: k, ready: true, hole: 1 }; players[id + "p"] = { name: ["Kari", "Per", "Siri"][k], tid: id, team: name, scores: { 0: 3 }, joinedAt: 0 }; });
  const now = Date.now(), feed = {};
  [["Bogeybanden fikk birdie på Boca!", "🐦", -60], ["Skumtoppene: Vi er on fire!", "🔥", -120, "t2"], ["Humlenes beste hull så langt", "🐝", -200], ["Humlene fikk straff for søl", "💦", -300], ["Runden er i gang. Lykke til!", "⛳", -3600]]
    .forEach(([text, emo, s, tm]) => feed["k" + (now + s * 1000)] = { text, emo, at: now + s * 1000, ...(tm ? { kind: "cheer", team: tm } : {}) });
  await put("games/aval", { meta: { name: "Julebordgolf", createdAt: now, holes, mode: "teams", status: "live", startedAt: now - 3600e3, host: "x" }, teams, players, feed });
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: Number(process.env.VW) || 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer.aval", "1"); localStorage.setItem("pubgolf.team.aval", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-aval"); await wait(1400);
  await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(900);
  const r = await p.evaluate(() => [...document.querySelectorAll(".feed .fitem")].map(i => ({ txt: i.textContent.replace(/\s+/g, " ").trim(), btn: i.querySelector("[data-fteam]")?.dataset.fteam || "", label: i.querySelector("[data-fteam]")?.textContent || "" })));
  const by = s => r.find(x => x.txt.includes(s)) || {};
  check(by("fikk birdie").btn === "t1" && by("fikk birdie").label === "Bogeybanden", "birdie-saken: Bogeybanden er en knapp");
  check(!by("on fire").btn, "ropet: navnet er tekst, ikke knapp");
  check(by("fikk straff").btn === "t3", "straffen: Humlene er en knapp");
  check(!by("Humlenes beste").btn, "«Humlenes» blir ikke knapp");
  check(!by("Runden er i gang").btn, "sak uten lag har ingen knapp");
  check(by("fikk birdie").txt.replace(/^🐦 ?/, "").startsWith("Bogeybanden fikk birdie på Boca!"), `teksten er hel: «${by("fikk birdie").txt}»`);
  const box = await p.evaluate(() => { const b = document.querySelector('.feed [data-fteam="t3"]'); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(), a = getComputedStyle(b, "::after"); return { x: r.left + r.width / 2, y: r.top + r.height / 2, tall: r.height - parseFloat(a.top) - parseFloat(a.bottom) }; });
  check(box.tall >= 40, `trykkflaten er stor nok (${Math.round(box.tall)}px)`);
  await p.mouse.click(box.x, box.y); await wait(700);
  const sheet = await p.evaluate(() => { const s = document.getElementById("sheetbg"); return s ? s.querySelector("h3")?.textContent : ""; });
  check(sheet === "Humlene", `trykk åpner laget (${sheet})`);
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
