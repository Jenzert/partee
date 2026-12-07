// Two phones on the same team, a reload mid-round, and both tapping the same player at once.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const tee = async p => { await new Promise(r => setTimeout(r, 1800)); const g = p.locator("#teego"); if (await g.count()) await g.click(); await new Promise(r => setTimeout(r, 350)); };
(async () => {
  const holes = [{ name: "A", drink: "Pils", par: 3 }, { name: "B", drink: "Shot", par: 1 }, { name: "C", drink: "Vin", par: 2 }];
  await put("games/syncx", { meta: { name: "Sync", holes, createdAt: Date.now(), mode: "teams", status: "live", host: "other", awards: [] },
    teams: { t1: { name: "Ølbirdiene", emoji: "🐸", hole: 0, joinedAt: 1 } },
    players: { p1: { name: "Ola", tid: "t1", joinedAt: 1 }, p2: { name: "Kari", tid: "t1", joinedAt: 2 } } });
  const b = await chromium.launch(), mk = async (dev, team) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([dev, team]) => { if (location.protocol === "about:") return; if (!localStorage.getItem("pubgolf.dev")) { localStorage.setItem("pubgolf.dev", JSON.stringify(dev)); localStorage.setItem("pubgolf.tip", "true"); if (team) localStorage.setItem("pubgolf.team.syncx", JSON.stringify(team)); } }, [dev, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => console.log("ERR", e.message)); await p.goto(SITE + "#g-syncx"); await wait(900); return p;
  };
  const A = await mk("devA", "t1"), B = await mk("devB", null);
  await B.click("[data-claim=t1]"); await wait(600);
  check(await B.locator(".refrow").count() === 2, "mobil B tok over samme lag");
  await Promise.all([A.locator("[data-rs=p1][data-d='1']").click(), B.locator("[data-rs=p2][data-d='1']").click()]);
  await wait(1500);
  const vals = async p => (await p.locator(".refrow .val > [aria-hidden]").allTextContents()).map(s => s.trim()).join(",");
  check(await vals(A) === "3,3" && await vals(B) === "3,3", "begge ser begge slurkene: " + await vals(A) + " / " + await vals(B));
  await A.reload(); await wait(1200);
  check(await A.locator(".refrow").count() === 2 && await vals(A) === "3,3", "etter omlasting er A fortsatt på laget med slurkene");
  for (let k = 0; k < 3; k++) await Promise.all([A.locator("[data-rs=p1][data-d='1']").click(), B.locator("[data-rs=p1][data-d='1']").click()]);
  await wait(2500);
  check(await vals(A) === await vals(B), "samtidige trykk på samme spiller ender likt på begge: " + await vals(A) + " / " + await vals(B));
  await B.evaluate(() => { window.__sl = 0; new MutationObserver(() => { if (app.classList.contains("slr")) __sl++; }).observe(app, { attributes: true, attributeFilter: ["class"] }); });
  await A.click("#finish"); await wait(1500);
  check(await B.evaluate(() => __sl) > 0, "B glir over til neste hull i stedet for å hoppe");
  await wait(600); await tee(A);
  check((await B.locator(".refhead .holeno b").textContent()).trim() === "2", "når A går videre, følger B med til hull 2");
  await b.close(); process.exit(fails ? 1 : 0);
})();
