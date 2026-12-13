// Bytt bar: hullet husker baren det var planlagt på, så alle mobiler viser «🔁 Byttet fra Bar Robinet» på hullkortet og på ruta, og skjermleser hører «byttet fra …». Bytter man tilbake, forsvinner merket. Merket glir inn sammen med skiltet når byttet skjer, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Bar Robinet", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = gid => { const teams = {}, players = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3 }, joinedAt: 1 }; });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, t, rm, W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.cer." + g, "1"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, t]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return [ctx, p]; };
  const swap = async (p, name) => { await p.click("#swapbar"); await wait(500); await p.fill("#in-swap", name); await p.click("#swapform button[type=submit]"); await wait(400); };
  const head = p => p.evaluate(() => { const n = document.querySelector("#refhead .swapnote"); return n && { text: n.textContent.trim(), anim: getComputedStyle(n).animationName }; });
  const route = async p => { await p.click('[data-tab="route"]'); await wait(900); return p.evaluate(() => { const n = document.querySelectorAll(".lvl")[1]; const s = n.querySelector(".swapnote"), r = s?.getBoundingClientRect(), c = n.querySelector(".cap").getBoundingClientRect();
    return { text: s?.textContent.trim() || "", aria: n.querySelector(".node").getAttribute("aria-label"), inside: !!s && r.left >= c.left - 1 && r.right <= c.right + 1, h: r ? Math.round(r.height) : 0, sw: document.documentElement.scrollWidth }; }); };
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("bfra");
    const [ca, a] = await open("bfra", "t1", rm), [cb, c] = await open("bfra", "t2", rm);
    check(!(await head(a)), `${tg}: før bytte: ingen merke`);
    await swap(a, "Kafé Kaos");
    const h1 = (await get("games/bfra/meta/holes"))[1];
    check(h1.name === "Kafé Kaos" && h1.was === "Bar Robinet" && h1.swappedAt > 0, `${tg}: hullet husker den gamle baren (${h1.was})`);
    let r = await head(a);
    check(r && r.text === "🔁 Byttet fra Bar Robinet", `${tg}: hullkortet sier «Byttet fra Bar Robinet» (${r && r.text})`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.anim === "swapnotein"), `${tg}: merket ${rm === "reduce" ? "står stille" : "glir inn"} (${r && r.anim})`);
    await wait(2200); r = await head(c);
    check(r && r.text === "🔁 Byttet fra Bar Robinet", `${tg}: det andre lagets mobil viser det samme (${r && r.text})`);
    const ru = await route(c);
    check(ru.text === "🔁 Byttet fra Bar Robinet" && ru.inside && ru.h < 44, `${tg}: ruta viser merket innenfor teksten, høyst to linjer (${ru.text}, ${ru.h}px)`);
    check(/^Hull 2: Kafé Kaos, Pils, par 3, byttet fra Bar Robinet,/.test(ru.aria), `${tg}: skjermleser hører «byttet fra» (${ru.aria})`);
    if (rm === "reduce") {
      // A second swap still names the bar from the plan; swapping back to it clears the note.
      await swap(a, "Lorry 2"); let h = (await get("games/bfra/meta/holes"))[1]; check(h.was === "Bar Robinet", `andre bytte: fortsatt «fra Bar Robinet» (${h.was})`);
      await swap(a, "bar robinet"); h = (await get("games/bfra/meta/holes"))[1]; r = await head(a);
      check(!h.was && !r, `bytter man tilbake, forsvinner merket (${h.was})`);
    }
    await ca.close(); await cb.close();
  }
  await seed("bfra"); { const [ctx, p] = await open("bfra", "t1", "reduce", 320); await swap(p, "Et veldig langt barnavn på hjørnet"); const ru = await route(p); check(ru.sw <= 320 && ru.inside, `320 px: merket holder seg innenfor (${ru.sw})`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
