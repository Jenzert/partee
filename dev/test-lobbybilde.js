// v592: in the lobby each team card says whether the team has taken its photo for «Beste lagbilde» (gold «Lagbilde tatt» / dashed «Mangler lagbilde», red «Dere mangler lagbilde» on your own). No tags when the round has no photo award.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#3a3"/></svg>`).toString("base64");
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 }));
  const seed = (gid, awards) => put("games/" + gid, { meta: { name: "Fredagsgolf", host: "hostdev", mode: "teams", status: "lobby", createdAt: Date.now() - 600e3, holes, awards },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 0, joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", hole: 0, joinedAt: 2, photo: ph }, t3: { name: "Pilsfolket", emoji: "🦉", hole: 0, joinedAt: 3 } },
    players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t2", joinedAt: 2 }, p3: { name: "Ola", tid: "t3", joinedAt: 3 } } });
  await seed("lbild", [{ title: "Beste lagbilde", bonus: 2 }, { title: "Beste antrekk", bonus: 1 }]);
  await seed("lnobi", [{ title: "Beste antrekk", bonus: 1 }]);
  const b = await chromium.launch();
  const look = async gid => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"hostdev"'); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-" + gid); await wait(1800);
    await p.evaluate(() => document.querySelector('.lteam[data-lt="t3"]')?.scrollIntoView({ block: "center" })); await wait(400);
    if (SHOT) await p.screenshot({ path: `${SHOT}/lobbybilde-${gid}.png` });
    const r = await p.evaluate(() => Object.fromEntries(["t1", "t2", "t3"].map(id => { const c = document.querySelector(`.lteam[data-lt="${id}"]`), ok = c?.querySelector(".picoktag"), no = c?.querySelector(".nopictag");
      return [id, { ok: ok?.textContent || "", no: no?.textContent || "", noColor: no && getComputedStyle(no).color, okBg: ok && getComputedStyle(ok).backgroundColor, inside: !ok && !no || (t => t.right <= c.getBoundingClientRect().right)((ok || no).getBoundingClientRect()) }]; })));
    await ctx.close(); return r;
  };
  const a = await look("lbild"), n = await look("lnobi");
  check(/Lagbilde tatt/.test(a.t2.ok) && !a.t2.no, "laget med bilde får «📸 Lagbilde tatt»");
  check(a.t2.okBg && a.t2.okBg !== "rgba(0, 0, 0, 0)", "«Lagbilde tatt» står i gull");
  check(/^📷 Mangler lagbilde$/.test(a.t3.no) && !a.t3.ok, "et annet lag uten bilde får «Mangler lagbilde»");
  check(/Dere mangler lagbilde/.test(a.t1.no), "ditt eget lag får «Dere mangler lagbilde»");
  check(a.t1.noColor !== a.t3.noColor, "ditt eget lag står i rødt, de andre i grått");
  check(Object.values(a).every(x => x.inside), "merkene holder seg inne i kortet");
  check(Object.values(n).every(x => !x.ok && !x.no), "uten lagbilde-kåring står det ingen merker");
  await b.close(); process.exit(fails ? 1 : 0);
})();
