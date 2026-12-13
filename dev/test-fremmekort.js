// Etter «Vi er fremme» slutter gåkortet å snakke om gåturen: det sier hva dere skal bestille, «Vis vei» blir en knapp ned til slurkene, og linja om de andre lagene snakker fra baren («er på vei hit», «er her også», «Dere kom først hit»). Pilen nikker og overskriften lyser kort, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 59.9139, 10.7522], ["Boca", 59.9155, 10.7560], ["Kniven", 59.9170, 10.7590], ["Lorry", 59.92, 10.76]].map(([name, lat, lon]) => ({ name, drink: "Pils", par: 3, lat, lon }));
  const seed = (gid, other) => { const teams = {}, players = {};
    [["Bogeybanden", "🐸", 1], ["Skumtoppene", "🦊", other.hole]].forEach(([name, emoji, hole], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: k && other.there ? { 0: 3, 1: 3 } : { 0: 3 }, joinedAt: 1 }; players["q" + k] = { name: "Q" + k, tid: "t" + (k + 1), team: name, scores: { 0: 4 }, joinedAt: 2 }; });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); localStorage.setItem("pubgolf.cer." + g, "1"); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return [ctx, p]; };
  const st = p => p.evaluate(() => { const w = document.querySelector(".walkcard"); if (!w) return null; const d = w.querySelector("#wkdown");
    return { here: w.classList.contains("here"), small: w.querySelector(".grow .small")?.textContent.trim(), vei: !!w.querySelector("a.btn"), down: d && { aria: d.getAttribute("aria-label"), text: d.textContent.trim(), anim: getComputedStyle(d.querySelector("span")).animationName, top: Math.round(d.getBoundingClientRect().top), wTop: Math.round(w.querySelector(".grow").getBoundingClientRect().top) }, co: w.querySelector(".wkco span:last-child")?.textContent.trim(), sw: document.documentElement.scrollWidth }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("fkort", { hole: 1 });
    const [ctx, p] = await open("fkort", rm); let r = await st(p);
    check(r && !r.here && /min å gå/.test(r.small) && r.vei && !r.down && r.co === "Skumtoppene skal også dit", `${tg}: på vei: avstand, «Vis vei» og «skal også dit» (${r && r.small} / ${r && r.co})`);
    await p.click("#arrived"); await wait(400); r = await st(p);
    check(r && r.here && r.small === "Bestill Pils og skål!", `${tg}: fremme: kortet sier hva dere skal bestille (${r && r.small})`);
    check(r && !r.vei && r.down && r.down.text.startsWith("Slurker") && r.down.aria === "Gå ned til slurkene", `${tg}: «Vis vei» er byttet med en knapp ned til slurkene (${r && r.down && r.down.text})`);
    check(r && r.down && Math.abs(r.down.top - r.down.wTop) < 30, `${tg}: knappen står på samme rad som baren (${r && r.down && r.down.top - r.down.wTop})`);
    check(r && r.co === "Skumtoppene er på vei hit", `${tg}: de andre «er på vei hit» (${r && r.co})`);
    check(r && r.down && (rm === "reduce" ? r.down.anim === "none" : r.down.anim === "wkdownbob"), `${tg}: pilen ${rm === "reduce" ? "står stille" : "nikker"} (${r && r.down && r.down.anim})`);
    // The button takes them down to the score list, whose heading lights up briefly.
    await p.evaluate(() => scrollTo(0, 0)); await wait(200);
    await p.click("#wkdown"); await wait(80);
    const glow = await p.evaluate(() => { const h = document.querySelector(".refhead ~ .lbl-row"); return h && { on: h.classList.contains("wkglow"), anim: getComputedStyle(h.querySelector("strong")).animationName }; });
    check(glow && glow.on && (rm === "reduce" ? glow.anim === "none" : glow.anim === "wkglow"), `${tg}: overskriften over slurkene ${rm === "reduce" ? "markeres uten bevegelse" : "lyser kort"} (${glow && glow.anim})`);
    await wait(900);
    const pos = await p.evaluate(() => { const h = document.querySelector(".refhead ~ .lbl-row").getBoundingClientRect(); return { y: Math.round(h.top), sy: Math.round(scrollY) }; });
    check(pos.sy > 100 && pos.y > 60 && pos.y < 300, `${tg}: siden har rullet ned til slurkene (${pos.sy}/${pos.y})`);
    await ctx.close();
  }
  // The other team already scored here: «er her også». Nobody else near: «Dere kom først hit».
  await seed("fkort2", { hole: 1, there: true }); { const [ctx, p] = await open("fkort2", "reduce"); await p.click("#arrived"); await wait(300); const r = await st(p); check(r && r.co === "Skumtoppene er her også", `de andre har ført her: «er her også» (${r && r.co})`); await ctx.close(); }
  await seed("fkort3", { hole: 0 }); { const [ctx, p] = await open("fkort3", "reduce"); let r = await st(p); const before = r && r.co; await p.click("#arrived"); await wait(300); r = await st(p); check(before === "Dere er først ute hit" && r && r.co === "Dere kom først hit", `først: «${before}» blir «${r && r.co}»`); await ctx.close(); }
  // 320 px: nothing spills.
  await seed("fkort", { hole: 1 }); { const [ctx, p] = await open("fkort", "reduce", 320); await p.click("#arrived"); await wait(300); const r = await st(p); check(r && r.sw <= 320 && r.down, `320 px: ingen sidelengs rulling (${r && r.sw})`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
