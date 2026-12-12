// Stor tekst (150 % og 200 %) på en liten iPhone (320×568): hull-kortet, slurkeradene, tavla og lagene får plass, og rival-knappen, minihodet, kveldstallene og «Ferdig med hull» viser hele teksten.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const probe = p => p.evaluate(() => {
  const out = [], W = innerWidth;
  for (const el of document.querySelectorAll("#app *, #ctabar *")) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el); if (!r.width || cs.visibility === "hidden" || cs.position === "fixed") continue;
    const clipped = (() => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.overflowX !== "visible" && n.getBoundingClientRect().right <= W + 1) return true; } return false; })();
    if (r.right > W + 1 && !clipped && !el.closest(".photorow, .dots, [class*=scroll], .hscroll, .marquee, .ticker")) out.push(`bred: ${(el.id || el.className || el.tagName).toString().slice(0, 40)} ${Math.round(r.right)}`);
    if (el.clientWidth > 2 && el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== "visible" && cs.textOverflow !== "ellipsis" && !/\d/.test(cs.webkitLineClamp || "")) out.push("kuttet: «" + el.textContent.trim().slice(0, 24) + "»");
  }
  // Buttons inside one row must not lie on top of each other.
  const bs = [...document.querySelectorAll("#app button, #ctabar button")].map(b => [b, b.getBoundingClientRect()]).filter(([, r]) => r.width > 0);
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const [a, ra] = bs[i], [b, rb] = bs[j];
    if (a.contains(b) || b.contains(a)) continue;
    const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ox > 4 && oy > 4 && !a.closest("#ctabar") === !b.closest("#ctabar")) out.push(`overlapp: «${a.textContent.trim().slice(0, 14)}» / «${b.textContent.trim().slice(0, 14)}»`); }
  return [...new Set(out)].slice(0, 6);
});
(async () => {
  const holes = [["Schouskjelleren Mikrobryggeri", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils 0,5", par, challenge: { type: "bar", text: "Skål med bartenderen." } }));
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
  const players = {}; ["Jens", "Ola", "Ingrid-Marie", "Kristoffer"].forEach((n, j) => players["p" + j] = { name: n, tid: "t1", scores: { 0: 3 }, joinedAt: j + 1 });
  players.q0 = { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 9 };
  const b = await chromium.launch();
  for (const pct of [150, 200]) {
    const gid = "bgs" + pct;
    await put("games/" + gid, null);
    await put("games/" + gid, { meta: { name: "Stor tekst", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 1800e3, host: "bigdev", awards: [{ title: "Beste lagbilde", bonus: 2 }, { title: "Beste lagnavn", bonus: 2 }] },
      teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1, holeAt: Date.now() - 300e3, photo: ph("#c84") }, t2: { name: "Skumtoppene med veldig langt navn", emoji: "🦊", hole: 1, joinedAt: 2, photo: ph("#48c") } }, players });
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, fs]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"bigdev"'); localStorage.setItem("pubgolf.team." + g, '"t1"');
      document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${fs}px}`; document.head.append(s); }); }, [gid, 16 * pct / 100]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-" + gid); await wait(1500);
    const step = async (n, t) => { await wait(600); const r = await probe(p); check(!r.length, `${pct} %: ${t} ` + r.join(" | ")); if (SHOT) await p.screenshot({ path: `${SHOT}/${pct}-${n}.png`, fullPage: true }); };
    await step("pavei", "på vei");
    const a = p.locator("#arrived"); if (await a.count()) await a.click();
    await p.locator("[data-rs=p0][data-d='1']").click(); await p.locator("[data-rch=p1]").click();
    await step("hull", "hull-kortet og slurkeradene");
    const g = await p.evaluate(async () => { const rt = document.querySelector(".rival .rtxt"), tn = [...document.querySelectorAll(".tnight span")], cta = document.querySelector("#ctabar"), tab = document.querySelector("nav.tabs button[aria-current=page]");
      scrollTo(0, 900); await new Promise(r => setTimeout(r, 500)); const mini = document.querySelector(".refmini.show strong");
      return { rival: rt ? rt.scrollHeight <= rt.clientHeight + 2 && rt.scrollWidth <= rt.clientWidth + 1 : true, tn: tn.every(x => x.scrollWidth <= x.clientWidth + 1), mini: mini ? mini.scrollWidth <= mini.clientWidth + 1 : null, cta: cta.getBoundingClientRect().height, tabLines: Math.round(tab.getBoundingClientRect().height) }; });
    check(g.rival, `${pct} %: rival-knappen viser hele teksten`);
    check(g.tn, `${pct} %: kveldstallene (slurker, birdies, utfordringer) får plass`);
    check(g.mini === true, `${pct} %: minihodet viser hele barnavnet «Boca»`);
    check(g.cta <= 90, `${pct} %: «Ferdig med hull» tar ikke halve skjermen (${Math.round(g.cta)} px)`);
    await p.click('[data-tab="board"]'); await step("tavla", "tavla og kåringene");
    check(await p.evaluate(() => { const m = document.querySelector(".masthead"), i = m?.querySelector("i"); return !!i && i.getBoundingClientRect().right <= m.getBoundingClientRect().right + 1; }), `${pct} %: datoen i avisa får plass (v461)`);
    await p.click('[data-tab="teams"]'); await step("lagene", "lagene");
    check(await p.evaluate(() => [...document.querySelectorAll(".lteam .tnw")].filter(e => e.textContent === "Bogeybanden").every(e => e.getClientRects().length === 1)), `${pct} %: «Bogeybanden» står på én linje, ikke delt midt i ordet (v461)`);
    await ctx.close();
  }
  await b.close(); process.exit(fails ? 1 : 0);
})();
