// The host's phone dies mid-evening: another team takes over, ends the round, settles a tied «Beste lagbilde», and everyone gets the ceremony.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const page = async (gid, team, dev, skipCer = true) => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 720 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t, d, s]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); if (s) localStorage.setItem("pubgolf.cer." + g, "true"); }, [gid, team, dev, skipCer]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return p;
  };
  const tap2 = async (p, sel) => { await p.click(sel); await wait(300); await p.click(sel); await wait(1300); };
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const awards = [{ title: "Beste lagnavn", bonus: 2, winner: "" }, { title: "Beste lagbilde", bonus: 2, winner: "" }];
  const T = { t1: ["Bogeybanden", "🐸", "#c84"], t2: ["Skumtoppene", "🦊", "#48c"], t3: ["Hole in Wine", "🐝", "#8c4"] };
  const seed = async (gid, status) => {
    const teams = {}, players = {}, photos = {};
    for (const [tid, [name, emoji, c]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: status === "lobby" ? 0 : 1, holeAt: Date.now() - 60e3 }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: status === "lobby" ? {} : { 0: 3 }, joinedAt: 1 }; photos[tid] = { img: ph(c) }; }
    await put("games/" + gid, { meta: { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status, startedAt: Date.now() - 1800e3, current: 0, host: "gonehost", awards }, teams, players, photos });
  };
  // 1. Lobby: the host never shows up. A team starts from its own phone and becomes the host.
  await seed("vertlb", "lobby");
  let p = await page("vertlb", "t1", "devv1");
  check(await p.$("#forcestart"), "lobbyen viser «Verten borte? Start herfra»");
  await tap2(p, "#forcestart");
  let m = await get("games/vertlb/meta"), feed = Object.values(await get("games/vertlb/feed") || {}).map(f => f.text);
  check(m.status === "live" && m.host === "devv1", "runden starter, og laget som startet er nå vert");
  check(feed.some(t => /Bogeybanden tok over som vert/.test(t)), "avisa sier hvem som tok over");
  await p.context().close();
  // 2. Live: the host's phone is dead. Team 2 takes over from the board, and can then end the round.
  await seed("vertlv", "live");
  const p2 = await page("vertlv", "t2", "devv2");
  await p2.click('[data-tab="board"]'); await wait(900);
  check(!(await p2.$("#endgame")), "før overtakelsen kan ikke et lag som er midt i runden avslutte");
  check(await p2.$("#takehost"), "tavla viser «Verten borte? Ta over som vert»");
  await tap2(p2, "#takehost");
  m = await get("games/vertlv/meta");
  check(m.host === "devv2", "første trykk spør, andre trykk gjør laget til vert");
  check(!(await p2.$("#takehost")) && await p2.$("#endgame"), "den nye verten får avslutt-knappen");
  await tap2(p2, "#endgame");
  m = await get("games/vertlv/meta");
  check(m.status === "done", "den nye verten avslutter runden for alle");
  // 3. Everyone votes, and «Beste lagbilde» ends in a three-way tie.
  await put("games/vertlv/votes", { t1: { 0: "t2", 1: "t3" }, t2: { 0: "t1", 1: "t1" }, t3: { 0: "t1", 1: "t2" } });
  const p1 = await page("vertlv", "t1", "devv1"); await p1.click('[data-tab="board"]').catch(() => {}); await wait(1200);
  const tie1 = await p1.locator(".atie").first().innerText().catch(() => "");
  check(/verten avgjør/.test(tie1) && !/Én stemme til/.test(tie1), "når alle har stemt, ber ikke appen om én stemme til: «" + tie1.slice(0, 70) + "»");
  await wait(1200); await p2.click('[data-tab="board"]').catch(() => {}); await wait(900);
  const pick = p2.locator('.hostpick [data-award="1"][data-t="t1"]');
  check(await pick.count() === 1, "den nye verten kan avgjøre likt i «Beste lagbilde»");
  await pick.click(); await wait(1300);
  m = await get("games/vertlv/meta");
  check(m.awards[1].winner === "t1", "vertens valg blir lagret");
  // 4. The old host comes back on a new phone. Nothing is left to take over, so the button is gone.
  const p0 = await page("vertlv", "", "newphone"); await p0.click('[data-tab="board"]').catch(() => {}); await wait(600);
  check(!(await p0.$("#takehost")), "en mobil uten lag kan ikke ta over");
  await wait(600); await p1.reload(); await wait(1500); await p1.click('[data-tab="board"]').catch(() => {}); await wait(700);
  check(!(await p1.$("#takehost")), "når alt er avgjort etter målgang, er «ta over» borte");
  // 5. A fresh phone gets the whole ceremony, with the photo award won by team 1.
  const p3 = await page("vertlv", "t3", "devv3", false); let saw = "";
  for (let k = 0; k < 40 && await p3.$(".ceremony"); k++) {
    const t = await p3.locator(".ceremony").innerText().catch(() => "");
    if (/lagbilde/i.test(t)) saw = t;
    if (await p3.$("#cerclose")) break;
    await p3.locator(".ceremony").click({ force: true, position: { x: 180, y: 420 } }).catch(() => {}); await wait(700);
  }
  check(/Bogeybanden/.test(saw), "premieutdelingen viser at Bogeybanden vant «Beste lagbilde»");
  check(await p3.$("#cerclose"), "premieutdelingen går helt til slutt");
  // 6. Done with a tie and no host at all: any team can take over to settle it.
  await seed("vertdn", "done"); await put("games/vertdn/votes", { t1: { 1: "t3" }, t2: { 1: "t1" }, t3: { 1: "t2" } });
  const p4 = await page("vertdn", "t3", "devv4"); await p4.click('[data-tab="board"]').catch(() => {}); await wait(800);
  check(await p4.$("#takehost"), "etter målgang med likt og ingen vert kan et lag ta over");
  await b.close(); process.exit(fails ? 1 : 0);
})();
