// v605: nine bars on a 320×568 phone: every bar of the route card is on screen. (Based on test-historie.js.)
// v601: Kveldens historie. A finished round plays back as a story: cover, route, best shot, photos, duels, titles, awards, winner.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };

(async () => {
  await fetch(DB + "/__reset");
  const holes = [["Schouskjelleren", 1], ["Bar Boca", 0], ["Café Sara", 1], ["Lorry", 0], ["Tilt", 0], ["Bortenfor", 1], ["Hendrix Ibsen", 0], ["Dattera til Hagen", 1], ["Grünerhagen", 0]].map(([name, ute]) => ({ name, drink: "Øl", par: 3, ...(ute ? { ute: true } : {}) })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  await put("games/hist", { meta: { name: "Fredagsgolf", area: "Grünerløkka", host: "hostdev", mode: "teams", status: "done", startedAt: Date.now() - 4 * 3600e3, endedAt: Date.now() - 30e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2, winner: "t2" }, { title: "Beste antrekk", bonus: 1, winner: "t3" }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 3, done: true, joinedAt: 1, duel: { to: "t2", hole: 1, at: 5 } }, t2: { name: "Gløgg", emoji: "🐸", hole: 3, done: true, joinedAt: 2 }, t3: { name: "Pilsfolket med veldig langt navn", emoji: "🦉", hole: 3, done: true, joinedAt: 3 } },
    players: { p1: { name: "Jens", tid: "t1", scores: sc([3, 2, 3, 4, 3, 3, 3, 3, 3]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3, 3, 1, 3, 3, 3, 3, 3, 3]), joinedAt: 2 }, p3: { name: "Ola", tid: "t3", scores: sc([4, 4, 3, 3, 3, 3, 3, 3, 3]), joinedAt: 3 }, p4: { name: "Siri", tid: "t1", scores: sc([2, 3, 3, 3, 3, 3, 3, 3, 3]), joinedAt: 4 } } });
  const b = await chromium.launch();
  const W = +process.env.VW || 375;
  const ctx = await b.newContext({ viewport: { width: W, height: 568 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.hist", '"t1"'); localStorage.setItem("pubgolf.cer.hist", "true"); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-hist"); await wait(2000);

  await put("games/hist/photos/t2", { img: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", tid: "t2", at: 1 }); await wait(1200);
  if (await p.locator("#storyopen").count() === 0) { await p.evaluate(() => { view.tab = "board"; rerender(); }); await wait(500); }
  check(await p.locator("#storyopen").count() === 1, "den ferdige tavla har «Se kveldens historie»");
  if (SHOT) { await p.locator("#storyopen").scrollIntoViewIfNeeded(); await p.screenshot({ path: SHOT + "/hist-knapp.png" }); }
  await p.click("#storyopen"); await wait(700);
  const kinds = await p.$$eval(".stslide", s => s.map(x => x.className.match(/st-(\w+)/)[1]));
  check(kinds[0] === "cover" && kinds[kinds.length - 1] === "win", "historien starter med forsiden og slutter med vinneren: " + kinds.join(","));
  ["route", "shot", "pics", "duels", "titles", "awards"].forEach(k => check(kinds.includes(k), "historien har kortet " + k));
  check(await p.locator(".stbars i").count() === kinds.length, "en strek per kort øverst");
  for (let k = 0; k < kinds.length; k++) {
    await wait(700);
    const o = await p.evaluate(() => { const s = document.querySelector(".stslide.on"); return { k: s.className, over: s.scrollHeight - s.clientHeight, wide: s.scrollWidth - s.clientWidth }; });
    check(o.over <= 2 && o.wide <= 2, `kort ${kinds[k]} får plass: ${o.over}/${o.wide}`);
    if (kinds[k] === "route") { await wait(1600); const lb = await p.evaluate(() => { const s = document.querySelector(".stslide.on"), li = [...s.querySelectorAll(".stroute li")].pop(); return Math.round(s.getBoundingClientRect().bottom - li.getBoundingClientRect().bottom); }); check(lb >= 0, "siste bar på ruta er synlig: " + lb); }
    if (SHOT) await p.screenshot({ path: `${SHOT}/hist9-${k}.png` });
    if (k < kinds.length - 1) await p.click(".stnext", { position: { x: 100, y: 200 } });
  }
  
  check(await p.locator("#stshare").isVisible(), "vinnerkortet har «Del resultatet»");
  await p.click(".stprev", { position: { x: 20, y: 200 } }); await wait(300);
  check(await p.$eval(".stslide.on", s => s.className.includes("st-awards")), "trykk til venstre går ett kort tilbake");
  await p.keyboard.press("Escape"); await wait(400);
  check(await p.locator(".story").count() === 0, "Esc lukker historien");
  // it moves on by itself
  await p.click("#storyopen"); await wait(5800);
  check(await p.$eval(".stslide.on", s => s.className.includes("st-route")), "kortene går videre av seg selv");
  await p.click(".stx"); await wait(400);
  check(await p.locator(".story").count() === 0, "✕ lukker historien");
  await b.close(); process.exit(fails ? 1 : 0);
})();
