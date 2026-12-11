// Two phones on the same team score different players and tap «Ferdig» at the same moment.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const tee = async p => { await new Promise(r => setTimeout(r, 1800)); const g = p.locator("#teego"); if (await g.count()) await g.click(); await new Promise(r => setTimeout(r, 350)); };
(async () => {
  const holes = [{ name: "A", drink: "Pils", par: 3 }, { name: "B", drink: "Shot", par: 1 }, { name: "C", drink: "Vin", par: 2 }];
  await put("games/samex", { meta: { name: "Sync", holes, createdAt: Date.now(), mode: "teams", status: "live", host: "other", awards: [] },
    teams: { t1: { name: "Ølbirdiene", emoji: "🐸", hole: 0, joinedAt: 1 } },
    players: { p1: { name: "Ola", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t1", joinedAt: 2 } } });
  const b = await chromium.launch(), mk = async (dev, team) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([dev, team]) => { if (location.protocol === "about:") return; if (!localStorage.getItem("pubgolf.dev")) { localStorage.setItem("pubgolf.dev", JSON.stringify(dev)); localStorage.setItem("pubgolf.tip", "true"); if (team) localStorage.setItem("pubgolf.team.samex", JSON.stringify(team)); } }, [dev, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => console.log("ERR", e.message)); await p.goto(SITE + "#g-samex"); await wait(900); return p;
  };
  const A = await mk("devA", "t1"), B = await mk("devB", "t1");
  const get = async p => (await fetch(`${DB}/games/samex/${p}.json`)).json();
  const vals = async p => (await p.locator(".refrow .val > [aria-hidden]").allTextContents()).map(s => s.trim()).join(",");
  const hole = async p => (await p.locator(".refhead .holeno b").first().textContent().catch(() => "?")).trim();
  for (let h = 0; h < 2; h++) {
    if (h) { for (const p of [A, B]) { await tee(p); const a = p.locator("#arrived"); if (await a.count()) await a.click(); } await wait(700); }
    await Promise.all([A.locator("[data-rs=p1][data-d='1']").click(), B.locator("[data-rs=p2][data-d='1']").click()]);
    await wait(1200);
    check(await vals(A) === await vals(B) && !(await vals(A)).includes("–"), `hull ${h + 1}: begge mobilene ser begge slurkene (${await vals(A)} / ${await vals(B)})`);
    // Both press at once. If the other phone's finish lands first, this phone's button is gone: the team has already moved on,
    // which is right, so a vanished button is not a failure. What matters is checked below: one hole forward, both sips kept.
    const press = p => p.click("#finish", { timeout: 4000 }).then(() => 1, () => 0);
    const pressed = (await Promise.all([press(A), press(B)])).reduce((a, b) => a + b, 0);
    if (!pressed) check(false, `hull ${h + 1}: ingen av mobilene fikk trykket «Ferdig»`);
    await wait(2500);
    const t = await get("teams/t1"), ps = await get("players");
    check(t.hole === h + 1, `hull ${h + 1}: laget gikk nøyaktig ett hull videre (hole=${t.hole})`);
    check(Number.isFinite(ps.p1.scores?.[h]) && Number.isFinite(ps.p2.scores?.[h]), `hull ${h + 1}: begge slurkene ble lagret`);
  }
  await tee(A); await tee(B); await wait(800);
  check(await hole(A) === "3" && await hole(B) === "3", `begge mobilene står på hull 3 etterpå (${await hole(A)} / ${await hole(B)})`);
  const C = await mk("devC", null); await C.click('[data-tab="board"]').catch(() => {}); await wait(1200);
  const posts = (await C.locator(".fitem").allTextContents()).filter(t => /Ølbirdiene|Ola|Kari/.test(t));
  check(posts.length === 2, `avisa viser ett innlegg per hull, ikke to (${posts.length})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
