// Dommerkveld med mange spillere: lagbrikker over lista viser hvor mange på hvert lag som er ført på hullet, blir grønne med hake når laget er ferdig, og hopper til laget. Glimtet på kortet bare uten redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { text: "Skål med bartenderen" } }));
  const all = [["Jens", "Bogey"], ["Ola", "Bogey"], ["Kari", "Bogey"], ["Siri", "Skum"], ["Per", "Skum"], ["Mia", "Skum"], ["Ali", "Vin"], ["Eva", "Vin"]];
  const seed = (gid, list) => { const players = {}; list.forEach(([nm, t], k) => players["p" + k] = { name: nm, team: t, scores: Object.assign({ 0: 3 }, k < 2 ? { 1: k + 2 } : {}), joinedAt: k });
    return put("games/" + gid, { meta: { name: "Dommerkveld", createdAt: Date.now(), holes, mode: "ref", status: "live", startedAt: Date.now() - 1800e3, host: "refdev", current: 1 }, players }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"refdev"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1800);
    if (await p.$("#arrived")) { await p.click("#arrived"); await wait(500); } return [ctx, p]; };
  const chips = p => p.evaluate(() => [...document.querySelectorAll(".refjump .rjchip")].map(c => ({ t: c.querySelector("b").textContent, n: c.querySelector("em").textContent, done: c.classList.contains("done"), label: c.getAttribute("aria-label") })));
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("rjump8", all); const [ctx, p] = await open("rjump8", rm);
    let c = await chips(p);
    check(c.length === 3 && c.map(x => x.t + " " + x.n).join(", ") === "Bogey 2/3, Skum 0/3, Vin 0/2", `${tg}: tre lagbrikker med antall ført (${c.map(x => x.t + " " + x.n).join(", ")})`);
    check(c[0].label === "Bogey: 2 av 3 ført", `${tg}: skjermleser får «${c[0].label}»`);
    await p.locator("[data-rs=p2][data-d='1']").click(); await wait(700);
    c = await chips(p); check(c[0].done && c[0].n === "✓" && c[0].label === "Bogey: alle ført", `${tg}: Bogey blir grønn med hake når Kari er ført`);
    await p.locator('[data-jump]').nth(2).click(); await wait(80);
    const ping = await p.evaluate(() => { const g = document.querySelector('[data-tgrp]:last-of-type, .refteam:nth-last-of-type(1)'); const v = [...document.querySelectorAll(".refteam")].find(x => /Vin/.test(x.querySelector(".teamhead")?.textContent || "")); return v ? { cls: v.classList.contains("jumped"), anim: getComputedStyle(v).animationName } : null; });
    check(rm === "reduce" ? ping && (!ping.cls || ping.anim === "none") : ping && ping.cls && ping.anim === "rjping", `${tg}: ${rm === "reduce" ? "ingen glimt" : "Vin-kortet glimter"} (${ping && ping.anim})`);
    await wait(rm === "reduce" ? 200 : 1200);
    const pos = await p.evaluate(() => { const v = [...document.querySelectorAll(".refteam")].find(x => /Vin/.test(x.querySelector(".teamhead")?.textContent || "")), bar = document.getElementById("bar").getBoundingClientRect().bottom; return { top: v.getBoundingClientRect().top, bar, end: scrollY >= document.documentElement.scrollHeight - innerHeight - 2, vis: v.getBoundingClientRect().top < innerHeight - 200 }; });
    check(pos.top >= pos.bar - 2 && (pos.top <= pos.bar + 40 || (pos.end && pos.vis)), `${tg}: trykk på Vin ruller laget fram under topplinja (${Math.round(pos.top)} / ${Math.round(pos.bar)}${pos.end ? ", nederst på siden" : ""})`);
    await p.evaluate(() => scrollTo(0, 0)); await p.locator('[data-jump]').nth(1).click(); await wait(rm === "reduce" ? 200 : 1200);
    const p2 = await p.evaluate(() => { const v = [...document.querySelectorAll(".refteam")].find(x => /Skum/.test(x.querySelector(".teamhead")?.textContent || "")); return { top: v.getBoundingClientRect().top, bar: document.getElementById("bar").getBoundingClientRect().bottom }; });
    check(p2.top >= p2.bar - 2 && p2.top <= p2.bar + 40, `${tg}: trykk på Skum legger laget rett under topplinja (${Math.round(p2.top)} / ${Math.round(p2.bar)})`);
    await ctx.close();
  }
  // Few players or one team: no chips.
  await seed("rjump3", all.slice(0, 3)); { const [ctx, p] = await open("rjump3", "reduce"); check((await chips(p)).length === 0, "tre spillere på ett lag: ingen lagbrikker"); await ctx.close(); }
  await seed("rjump4", [["A", "X"], ["B", "X"], ["C", "Y"], ["D", "Y"]]); { const [ctx, p] = await open("rjump4", "reduce"); check((await chips(p)).length === 0, "fire spillere: ingen lagbrikker"); await ctx.close(); }
  // 320 px: chips scroll inside their row, the page doesn't.
  await seed("rjump8", all); { const [ctx, p] = await open("rjump8", "reduce", 320); const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, row: document.querySelector(".refjump").getBoundingClientRect().right })); check(r.sw <= 320 && r.row <= 320, "320 px: brikkene ruller i sin egen rad, ikke siden"); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
