// Back days after a round: home offers the same route again, an old round opens quietly on its board (no drum, no confetti),
// and the route's top list gives the date, not «I kveld».
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/";
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let bad = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) bad++; };
const holes = ["Schouskjelleren", "Café Sara", "Bar Boca", "Tilt"].map(name => ({ name, drink: "Pils 0,5", par: 3, challenge: { type: "bar", text: "Skål på et annet språk." } }));
(async () => {
  const D = 864e5, now = Date.now();
  for (const [gid, ago, nm] of [["oldaa", 3, "Lørdagsgolf"], ["oldbb", 10, "Bursdagsrunden"], ["newcc", 0.1, "Kveldsgolf"]]) {
    await put(`games/${gid}`, null);
    await put(`games/${gid}/meta`, { name: nm, area: "Grünerløkka", holes, current: 3, createdAt: now - ago * D - 4 * 3600e3, mode: "teams", status: "done", host: "x", endedAt: now - ago * D, awards: [{ title: "Beste lagnavn", bonus: 2, winner: "" }] });
    for (const [tid, n, e] of [["t1", "Bogeybanden", "🐸"], ["t2", "Skumtoppene", "🦊"]]) {
      await put(`games/${gid}/teams/${tid}`, { name: n, emoji: e, hole: 4, done: true, ready: true, joinedAt: now - ago * D });
      await put(`games/${gid}/players/${tid}p0`, { name: tid === "t1" ? "Ola" : "Kari", tid, team: n, scores: { 0: 3, 1: tid === "t1" ? 2 : 4, 2: 3, 3: 3 }, joinedAt: now - ago * D });
      await put(`games/${gid}/votes/${tid}`, { 0: tid === "t1" ? "t2" : "t1" });
    }
  }
  const b = await chromium.launch();
  const open = async (mine) => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 667 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(m => { if (location.protocol === "about:" || sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1");
      localStorage.clear(); localStorage.setItem("pubgolf.dev", '"me1"'); for (const g of m) localStorage.setItem("pubgolf.team." + g.id, '"t2"'); localStorage.setItem("pubgolf.mine", JSON.stringify(m)); }, mine);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); bad++; });
    await p.addInitScript(() => { window.__conf = 0; document.addEventListener("DOMContentLoaded", () => { const c = document.getElementById("confetti"); if (c) new MutationObserver(() => { if (!c.hidden) window.__conf++; }).observe(c, { attributes: true }); }); });
    return [ctx, p];
  };
  const row = (id, nm, ago) => ({ id, name: nm, area: "Grünerløkka", n: 4, createdAt: now - ago * D - 4 * 3600e3, mode: "teams", st: "done", win: "🐸 Bogeybanden", pl: 2, of: 2 });
  // 1) Three days later
  let [ctx, p] = await open([row("oldaa", "Lørdagsgolf", 3), row("oldbb", "Bursdagsrunden", 10)]);
  await p.goto(SITE); await p.waitForTimeout(1200);
  const ag = await p.evaluate(() => { const a = document.querySelector(".againcard"); return a ? { id: a.dataset.again, t: a.innerText } : null; });
  ok(ag && ag.id === "oldaa" && /Spill «Lørdagsgolf» igjen/.test(ag.t), "forsiden tilbyr å spille siste ferdige rute igjen dager etter: " + (ag && ag.t.replace(/\n/g, " / ")));
  await p.click(".againcard"); await p.waitForTimeout(1600);
  const st = await p.evaluate(() => ({ cer: !!document.querySelector(".ceremony"), re: !!(document.getElementById("gorematch") || document.getElementById("rematch")), conf: window.__conf,
    rb: [...document.querySelectorAll(".rbrow.ours small")].map(s => s.innerText) }));
  ok(!st.cer, "en gammel runde åpner uten premieutdeling");
  ok(st.conf === 0, "og uten konfetti");
  ok(st.re, "revansjknappen står på tavla");
  ok(st.rb.length && st.rb.every(t => !/I kveld/.test(t) && /denne runden/.test(t)), "topplista sier dato og «denne runden», ikke «I kveld»: " + st.rb.join(" | "));
  ok(await p.evaluate(() => [...document.querySelectorAll("button")].some(b => /premieutdelingen igjen/i.test(b.innerText))), "«Se premieutdelingen igjen» er der");
  await ctx.close();
  // 2) Tonight: still «Én runde til?», and the ceremony plays as before
  [ctx, p] = await open([row("newcc", "Kveldsgolf", 0.1), row("oldaa", "Lørdagsgolf", 3)]);
  await p.goto(SITE); await p.waitForTimeout(1200);
  const ag2 = await p.evaluate(() => document.querySelector(".againcard")?.innerText || "");
  ok(/Én runde til\?/.test(ag2) && /Kveldsgolf/.test(ag2), "samme kveld står det fortsatt «Én runde til?»");
  await p.goto(SITE + "#g-newcc"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !!document.querySelector(".ceremony")), "en runde som nettopp er ferdig viser premieutdelingen som før");
  await ctx.close();
  // 3) Nothing finished in the last weeks: no card
  [ctx, p] = await open([{ ...row("oldbb", "Bursdagsrunden", 60), createdAt: now - 60 * D }]);
  await p.goto(SITE); await p.waitForTimeout(1000);
  ok(!(await p.evaluate(() => document.querySelector(".againcard"))), "ingen kort når siste runde er over halvannen måned gammel");
  await ctx.close(); await b.close();
  console.log(bad ? `${bad} feil` : "alt ok"); process.exit(bad ? 1 : 0);
})();
