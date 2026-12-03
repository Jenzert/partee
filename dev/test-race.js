// Two teams finish the last hole in the same instant; the round must still end, once.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
(async () => {
  const holes = [{ name: "A", drink: "Pils", par: 3 }, { name: "B", drink: "Shot", par: 1 }];
  await put("games/racex", { meta: { name: "Race", holes, createdAt: Date.now(), mode: "teams", status: "live", host: "hostdev", awards: [] },
    teams: { t1: { name: "En", emoji: "🐸", hole: 1, joinedAt: 1 }, t2: { name: "To", emoji: "🦊", hole: 1, joinedAt: 2 } },
    players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3, 1: 1 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2, 1: 1 }, joinedAt: 2 } } });
  const b = await chromium.launch(), pages = [];
  for (const [dev, tid] of [["d1", "t1"], ["d2", "t2"]]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([dev, tid]) => { if (location.protocol === "about:") return; localStorage.setItem("pubgolf.dev", JSON.stringify(dev)); localStorage.setItem("pubgolf.team.racex", JSON.stringify(tid)); }, [dev, tid]);
    const p = await ctx.newPage(); p.on("pageerror", e => console.log("ERR", e.message));
    await p.goto(SITE + "#g-racex"); pages.push(p);
  }
  await wait(1200);
  await Promise.all(pages.map(p => p.click("#finish")));
  await wait(5000);
  const g = await (await fetch(`${DB}/games/racex.json`)).json();
  const feed = Object.values(g.feed || {}).map(f => f.text);
  console.log(g.meta.status === "done" ? "✓ runden ble avsluttet" : "✗ status " + g.meta.status);
  console.log(feed.filter(t => t.includes("i mål")).length === 2 ? "✓ begge lag i mål i feeden" : "✗ feed " + feed.join(" | "));
  console.log((await pages[0].locator(".ceremony").count()) ? "✓ seremoni vises" : "✗ ingen seremoni");
  await b.close();
})();
