// A referee night: one phone keeps score for 4 teams (16 players) over 9 holes while a spectator follows the board.
// Measures how long a score tap takes on a slow phone (4x CPU throttle) and checks the spectator sees the same board.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const GID = "refnite", N = 9;
  const holes = Array.from({ length: N }, (_, i) => ({ name: "Bar " + (i + 1), drink: "Pils 0,5", par: 2 + (i % 3), challenge: { type: i % 2 && i < N - 1 ? "vei" : "bar", text: "Skål med bartenderen." } }));
  const names = [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"], ["Tee-totalt", "🦀"]];
  const teams = {}, players = {};
  names.forEach(([name, emoji], k) => { const tid = "t" + (k + 1); teams[tid] = { name, emoji, hole: 0, done: false, joinedAt: Date.now() + k };
    ["Anne", "Bjørn", "Cato", "Dina"].forEach((n, j) => players[`${tid}p${j}`] = { name: n + " " + "ABCD"[k], tid, team: name, scores: {}, pen: {}, ch: {}, joinedAt: Date.now() + k * 10 + j }); });
  await put("games/" + GID, null);
  await put("games/" + GID, { meta: { name: "Dommerkveld", area: "Løkka", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), current: 0, host: "x" }, teams, players });
  const b = await chromium.launch(), errors = [];
  const mk = async name => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { if (location.protocol === "about:") return; localStorage.setItem("pubgolf.tip", "true"); }, GID);
    const p = await ctx.newPage(); p.on("pageerror", e => errors.push(name + ": " + e.message)); await p.goto(SITE + "#g-" + GID); return p; };
  const ref = await mk("dommer"), fan = await mk("tilskuer");
  await wait(2000);
  const cdp = await ref.context().newCDPSession(ref); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await fan.click("[data-tab=board]").catch(() => {});
  const rows = await ref.locator("[data-rs][data-d='1']").count();
  check(rows >= 16, "dommeren ser alle 16 spillerne: " + rows);
  const taps = [];
  for (let h = 0; h < N; h++) {
    const n = await ref.locator("[data-rs][data-d='1']").count();
    for (let k = 0; k < n; k++) {
      const t = await ref.evaluate(k => new Promise(res => { const btn = document.querySelectorAll("[data-rs][data-d='1']")[k]; const t0 = performance.now(); btn.click(); requestAnimationFrame(() => setTimeout(() => res(performance.now() - t0), 0)); }), k);
      taps.push(t); if ((h + k) % 5 === 0) await ref.locator("[data-rs][data-d='1']").nth(k).click();
    }
    const last = h === N - 1; await ref.click("#refnext"); await wait(last ? 3000 : 1900);
    const go = ref.locator("#teego"); if (await go.count()) await go.click(); await wait(200);
  }
  taps.sort((a, b) => a - b);
  const med = taps[taps.length >> 1] | 0, p95 = taps[Math.floor(taps.length * .95)] | 0;
  console.log(`trykk på slurk-knappen med 4x tregere CPU: median ${med} ms, p95 ${p95} ms (${taps.length} trykk)`);
  check(p95 < 200, "dommervisningen svarer raskt nok med 16 spillere");
  await wait(2500);
  const g = await (await fetch(`${DB}/games/${GID}.json`)).json();
  check(Object.values(g.players).every(p => Object.keys(p.scores || {}).length === N), "alle 16 har ført alle 9 hull");
  check(g.meta.status === "done", "runden ble avsluttet: " + g.meta.status);
  const cer = await Promise.all([ref, fan].map(p => p.locator(".ceremony").count()));
  check(cer[0] === 1 && cer[1] === 1, "seremonien vises for dommeren og tilskueren: " + cer.join(","));
  for (const p of [ref, fan]) { await p.click(".ceremony").catch(() => {}); await wait(300); await p.click("#cerclose", { timeout: 4000 }).catch(() => {}); await wait(300); }
  await ref.reload(); await wait(1800);
  check(await ref.locator(".ceremony").count() === 0, "seremonien vises ikke på nytt etter omlasting");
  const sig = p => p.evaluate(() => standings(data.G).rows.map(r => r.p.name + ":" + r.toPar).join("|"));
  check(await sig(ref) === await sig(fan), "tilskueren ser samme tavle som dommeren");
  console.log("errors:", errors.length ? errors.slice(0, 5) : "none");
  await b.close();
})();
