// Referee night: one phone, eight players in three teams, three holes at 360 px. Quick scoring, star and penalty within reach,
// and the prize-giving and the share picture work with no team phones at all.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { text: "Skål med bartenderen" } }));
  const names = [["Jens", "Bogey"], ["Ola", "Bogey"], ["Kari", "Bogey"], ["Siri", "Skum"], ["Per", "Skum"], ["Mia", "Skum"], ["Ali", "Vin"], ["Eva", "Vin"]];
  const players = {}; names.forEach(([n, t], k) => players["p" + k] = { name: n, team: t, scores: {}, joinedAt: k });
  await put("games/dommer", { meta: { name: "Dommerkveld", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now(), host: "refdev", current: 0, awards: [{ title: "Beste lagbilde", bonus: 2 }, { title: "Beste skål", bonus: 1 }] }, players });
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"refdev"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-dommer"); await wait(1500);
  const tee = async () => { await wait(1800); for (let k = 0; k < 8; k++) { if (await p.$("#refnext") && !(await p.$("#sheetbg"))) return; const g = p.locator("#teego"); if (await g.count()) await g.click().catch(() => {}); else if (await p.$("#arrived")) await p.click("#arrived").catch(() => {}); await wait(500); } };
  let taps = 0; const tap = async s => { taps++; await p.locator(s).first().click(); await wait(250); };
  for (let h = 0; h < 3; h++) {
    await tee(); const t0 = taps;
    // Kari is one over, the rest on par; Jens gets the star on hole 1, Eva a penalty on hole 2.
    await tap("[data-rs=p2][data-d='1']"); await tap("[data-rs=p2][data-d='1']"); // first + starts on par, the second makes it one over
    if (h === 0) await tap("[data-rch=p0], [data-rch][data-pid=p0]");
    if (h === 1) { await tap("[data-rpen=p7], [data-rpen][data-pid=p7]"); await wait(400); await tap("[data-pk='0']"); }
    if (await p.$("#allpar")) await tap("#allpar");
    await tap("#refnext"); await wait(600);
    check(taps - t0 <= 6, `hull ${h + 1}: åtte spillere ført med ${taps - t0} trykk`);
  }
  const ps = await fetch(`${DB}/games/dommer/players.json`).then(r => r.json());
  check(Object.values(ps).every(x => [0, 1, 2].every(i => Number.isFinite(x.scores?.[i]))), "alle åtte har slurker på alle tre hull");
  check(ps.p2.scores[0] === holes[0].par + 1, "Kari fikk én over par");
  check(ps.p0.ch && Object.values(ps.p0.ch).length, "Jens fikk stjerna for utfordringen");
  check(ps.p7.pen && Object.values(ps.p7.pen).some(Boolean), "Eva fikk straffen");
  // Prize-giving on the referee phone.
  await wait(1500); let saw = 0;
  for (let k = 0; k < 30 && await p.$(".ceremony"); k++) { saw++; if (await p.$("#cerclose")) break; await p.locator(".ceremony").click({ force: true, position: { x: 180, y: 420 } }).catch(() => {}); await wait(600); }
  check(saw > 0 && await p.$("#cerclose"), "premieutdelingen kommer på dommermobilen og går til vinneren");
  const cer = await p.locator(".ceremony").innerText().catch(() => "");
  check(!/undefined|NaN/.test(cer), "ingen rare ord i premieutdelingen");
  await p.click("#cerclose"); await wait(1000);
  const png = await p.evaluate(async () => (await resultCanvas(data.G)).toDataURL("image/png").length).catch(e => "ERR " + e.message);
  check(typeof png === "number" && png > 20000, "delebildet lages uten lagmobiler");
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
