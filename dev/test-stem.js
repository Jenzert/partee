// Voting for «Beste lagbilde» from the board, 360 and 320 px: the sheet, the vote, moving it, the ribbon on your pick, and a tie.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg", "team1.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  const b = await chromium.launch(), errs = [];
  for (const W of [360, 320]) {
    const teams = {}, players = {}, photos = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene med langt navn", "🦊"], ["Hole in Wine", "🐝"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; photos["t" + (k + 1)] = { img: J[k] }; });
    await put("games/stemxx", null);
    await put("games/stemxx", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams, players, photos });
    const ctx = await b.newContext({ viewport: { width: W, height: 700 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.stemxx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
    await p.goto("http://localhost:8080/#g-stemxx"); await wait(1500); await p.click('[data-tab="board"]'); await wait(900);
    const fig = t => p.locator(`figure[data-picview][data-t="${t}"]`).first();
    // 1. First vote.
    await fig("t2").scrollIntoViewIfNeeded(); await fig("t2").click(); await wait(800);
    const vb = await p.locator("#picvote").boundingBox();
    check(vb && vb.y + vb.height <= 700 && vb.x >= 0 && vb.x + vb.width <= W, `${W}px: stemmeknappen er synlig i arket`);
    check(/Stem på dette bildet/.test(await p.locator("#picvote").innerText()), `${W}px: første stemme heter «Stem på dette bildet»`);
    await p.click("#picvote"); await wait(1200);
    let v = await fetch(`${DB}/games/stemxx/votes/t1.json`).then(r => r.json());
    check(v && v[0] === "t2", `${W}px: stemmen er lagret`);
    // 2. The sheet for the one you voted for wears a ribbon.
    await fig("t2").click(); await wait(800);
    check(await p.locator(".ppol .pvrib").count() === 1 && /angre/.test(await p.locator("#picvote").innerText()), `${W}px: bildet dere stemte på har «Deres stemme»-bånd og kan angres`);
    await p.keyboard.press("Escape"); await wait(600);
    // 3. Moving the vote says where it was.
    await fig("t3").scrollIntoViewIfNeeded(); await fig("t3").click(); await wait(800);
    const lbl = await p.locator("#picvote").innerText(), now = await p.locator(".pvnow").innerText().catch(() => "");
    check(/Flytt stemmen hit/.test(lbl) && /Skumtoppene/.test(now), `${W}px: et annet bilde tilbyr å flytte stemmen og sier hvor den er nå («${now.trim()}»)`);
    const over = await p.evaluate(() => [...document.querySelectorAll(".bsheet *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className).slice(0, 3));
    check(!over.length, `${W}px: ingenting i arket går utenfor skjermen ` + over.join(" | "));
    await p.click("#picvote"); await wait(300);
    const toast = await p.locator("#toast").innerText().catch(() => ""); await wait(900);
    v = await fetch(`${DB}/games/stemxx/votes/t1.json`).then(r => r.json());
    check(v[0] === "t3" && /flyttet fra Skumtoppene/.test(toast), `${W}px: stemmen flyttes, og meldingen sier det: «${toast.trim()}»`);
    // 4. A tie: one vote each for t2 and t3.
    await put("games/stemxx/votes/t3", { 0: "t2" }); await wait(1500);
    const tie = await p.locator(".atie").first().innerText().catch(() => "");
    check(/Likt mellom/.test(tie) && /Én stemme til avgjør/.test(tie), `${W}px: likt vises tydelig: «${tie.replace(/\s+/g, " ").slice(0, 70)}»`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
