// A whole night: 4 teams on 4 phones, 9 holes. Phone D loses signal for two holes, team C swaps a bar,
// two teams post photos, everyone votes, and the ceremony runs at the end. Checks the board against the database.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const GID = "nightx", N = 9;
  const bars = ["Schouskjelleren", "Café Sara", "Tilt", "Bar Boca", "Hytta", "Parkteatret", "Ølkompaniet", "Bortenfor", "Dattera"];
  const holes = bars.map((name, i) => ({ name, lat: 59.92 + i * 0.001, lon: 10.75 + i * 0.001, drink: "Pils 0,5", par: 2 + (i % 3), challenge: { type: i % 2 && i < N - 1 ? "vei" : "bar", text: "Skål med bartenderen." } }));
  const T = { t1: ["Bogeybanden", "🐸", ["Jens", "Ola"]], t2: ["Skumtoppene", "🦊", ["Kari", "Per", "Lise"]], t3: ["Hole in Wine", "🐝", ["Mia", "Siv"]], t4: ["Tee-totalt", "🦀", ["Ali", "Bo"]] };
  const teams = {}, players = {};
  for (const [tid, [name, emoji, ps]] of Object.entries(T)) { teams[tid] = { name, emoji, hole: 0, done: false, holeAt: Date.now(), ready: true, joinedAt: Date.now() };
    ps.forEach((n, k) => players[`${tid}p${k}`] = { name: n, tid, team: name, scores: {}, pen: {}, ch: {}, joinedAt: Date.now() + k }); }
  await put("games/" + GID, null);
  await put("games/" + GID, { meta: { name: "Kveldstest", area: "Grünerløkka", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now(), host: "hostdev1", awards: [{ title: "Beste lagnavn", bonus: 2 }, { title: "Beste lagbilde", bonus: 2 }] }, teams, players });
  const b = await chromium.launch(), errors = [], phones = {};
  for (const tid of Object.keys(T)) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.route("**overpass**", r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ elements: [{ type: "node", lat: 59.9241, lon: 10.7541, tags: { name: "Nye Naboen", amenity: "bar" } }] }) }));
    await ctx.addInitScript(([g, t, host]) => { if (location.protocol === "about:") return; localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); localStorage.setItem("pubgolf.tip", "true"); if (host) localStorage.setItem("pubgolf.dev", '"hostdev1"'); }, [GID, tid, tid === "t1"]);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(tid + ": " + e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|EventSource/.test(m.text())) errors.push(tid + " console: " + m.text()); });
    await p.goto(SITE + "#g-" + GID); phones[tid] = p;
  }
  await wait(2000);
  const photo = async p => { const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#holecam")]); await fc.setFiles(__dirname + "/team1.jpg"); await wait(600); };
  const scoreHole = async (p, h, tid) => {
    const n = await p.locator(".refrow").count();
    for (let k = 0; k < n; k++) { await p.locator("[data-rs][data-d='1']").nth(k).click(); if ((h + k + tid.length) % 4 === 0) await p.locator("[data-rs][data-d='1']").nth(k).click(); }
    if (h % 3 === 1) await p.locator("[data-rch]").first().click().catch(() => {});
  };
  let swapped = false, stuck = [];
  for (let h = 0; h < N; h++) {
    if (h === 2) await phones.t4.context().setOffline(true);
    for (const [tid, p] of Object.entries(phones)) {
      if (tid === "t1" && h === 4) { await p.click("#swapbar").catch(() => {}); await wait(1200); const nb = p.locator("[data-nb]").first(); if (await nb.count()) { await nb.click(); await wait(200); await nb.click(); await wait(1200); swapped = true; } else await p.click("#sheetclose").catch(() => {}); }
      if (h === 0 && (tid === "t1" || tid === "t2")) await photo(p);
      await scoreHole(p, h, tid);
      const fin = p.locator("#finish"); if (!(await fin.count())) { stuck.push(tid + "@" + h); continue; }
      await fin.click(); await wait(400);
      if (h < N - 1) { await wait(1700); const g = p.locator("#teego"); if (await g.count()) await g.click(); await wait(250); }
    }
    if (h === 3) { await phones.t4.context().setOffline(false); await wait(500); }
  }
  check(!stuck.length, "ingen mobil sto fast" + (stuck.length ? ": " + stuck.join(", ") : ""));
  check(swapped, "første lag på hull 5 byttet bar (før noen hadde ført der)");
  await wait(6000);
  const g = await (await fetch(`${DB}/games/${GID}.json`)).json();
  check(Object.values(g.teams).every(t => t.done), "alle lagene er i mål i databasen: " + Object.values(g.teams).map(t => t.hole + (t.done ? "✓" : "")).join(" "));
  const full = Object.values(g.players).every(p => Object.keys(p.scores || {}).length === N);
  check(full, "alle spillere har ført alle 9 hull (også laget som mistet nett)");
  check(g.meta.holes[4].name === "Nye Naboen", "den nye baren står i ruta for alle: " + g.meta.holes[4].name);
  check(g.meta.status === "done", "runden ble avsluttet: " + g.meta.status);
  check(Object.keys(g.photos || {}).length >= 2, "albumet har lagbildene: " + Object.keys(g.photos || {}).length);
  // the board on every phone agrees with the database
  const want = await phones.t1.evaluate(() => standings(data.G).teamRows.map(r => r.tm.name + ":" + r.total.toFixed(2)).join("|"));
  const boards = await Promise.all(Object.values(phones).map(p => p.evaluate(() => standings(data.G).teamRows.map(r => r.tm.name + ":" + r.total.toFixed(2)).join("|"))));
  check(boards.every(x => x === want), "alle fire mobilene viser samme tavle");
  // v627: votes are still open, so the board waits; «Vis vinneren nå» skips the wait on each phone
  const gates = await Promise.all(Object.values(phones).map(p => p.locator(".votegate").count()));
  check(gates.every(n => n === 1), "tavla venter på stemmene på alle mobilene: " + gates.join(","));
  for (const p of Object.values(phones)) { await p.click("#vgnow").catch(() => {}); }
  await wait(1500);
  const cer = await Promise.all(Object.values(phones).map(p => p.locator(".ceremony").count()));
  check(cer.every(n => n === 1), "seremonien vises på alle mobilene: " + cer.join(","));
  for (const p of Object.values(phones)) { await p.click(".ceremony").catch(() => {}); await wait(300); await p.click("#cerclose", { timeout: 4000 }).catch(() => {}); }
  for (const [tid, p] of Object.entries(phones)) { if (tid === "t1") continue; await p.click("[data-tab=board]").catch(() => {}); await wait(400); await p.locator("[data-vote='0']").first().click().catch(() => {}); await wait(300); }
  await wait(1500);
  const votes = await (await fetch(`${DB}/games/${GID}/votes.json`)).json();
  check(votes && Object.keys(votes).length >= 1, "stemmene kom fram: " + JSON.stringify(votes || {}).slice(0, 80));
  await phones.t1.click("[data-tab=board]").catch(() => {}); await wait(600);
  await phones.t1.screenshot({ path: __dirname + "/shots/night-board.png", fullPage: true });
  const outbox = await phones.t4.evaluate(() => localStorage.getItem("pubgolf.outbox"));
  check(!outbox || outbox === "[]" || outbox === "{}", "utboksen på mobilen som mistet nett er tom");
  console.log("errors:", errors.length ? errors.slice(0, 6) : "none");
  await b.close();
})();
