// Tabs and sheets on a slow phone (CPU 4x): each tab keeps its place, a sheet gives the page back where it was, nothing jumps.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.livexx", '"t1"');
    window.__ls = []; window.__cls = 0;
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__ls.push(e.duration))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-livexx"); await wait(1800);
  const cdp = await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const anchor = () => p.evaluate(() => { let el = null; for (let y = 300; y < 420 && (!el || /^(MAIN|BODY|HTML|SECTION)$/.test(el.tagName)); y += 8) el = document.elementFromPoint(180, y); /* a gap between cards is not something you look at */ const r = el?.getBoundingClientRect(); return { y: Math.round(scrollY), sel: el ? (el.className || el.tagName) + ":" + (el.textContent || "").trim().slice(0, 20) : "", top: r ? Math.round(r.top) : 0 }; });
  const tab = async k => { await p.evaluate(() => { window.__ls = []; window.__cls = 0; }); const t0 = Date.now(); await p.click(`[data-tab="${k}"]`); await wait(1400); return { ms: Date.now() - t0, long: await p.evaluate(() => Math.max(0, ...window.__ls)), cls: await p.evaluate(() => window.__cls) }; };
  // 1. Board, scrolled deep, out to two other tabs and back.
  await tab("board"); await p.evaluate(() => window.scrollTo(0, 1400)); await wait(900);
  const before = await anchor();
  const worst = { long: 0, cls: 0 };
  for (const k of ["teams", "route", "board"]) { const r = await tab(k); worst.long = Math.max(worst.long, r.long); worst.cls = Math.max(worst.cls, r.cls); }
  const after = await anchor();
  check(Math.abs(after.y - before.y) < 40, `tavla husker hvor du var (${before.y} → ${after.y})`);
  check(after.sel === before.sel, `samme ting midt på skjermen etter tur innom andre faner («${before.sel}» / «${after.sel}»)`);
  check(worst.long < 400, `ingen fanebytte låser mobilen lenge på treg CPU (lengste ${Math.round(worst.long)} ms)`);
  check(worst.cls < 0.1, `innholdet hopper ikke etter fanebytte (CLS ${worst.cls.toFixed(3)})`);
  // 2. Tapping the tab you're on goes to the top.
  await p.click('[data-tab="board"]'); await wait(1500);
  check(await p.evaluate(() => scrollY) < 5, "trykk på samme fane går til toppen");
  // 3. A sheet opened deep on the board gives the page back in the same place.
  await p.evaluate(() => window.scrollTo(0, 900)); await wait(800);
  const y0 = await p.evaluate(() => scrollY);
  const opener = await p.evaluate(() => { const el = [...document.querySelectorAll(".stand.tappable, [data-picview], .tstand, [data-team]")].find(e => { const r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 120; }); if (!el) return ""; el.setAttribute("data-probe", "1"); return el.className; });
  if (opener) {
    await p.click("[data-probe]"); await wait(1200);
    const open = await p.$("#sheetbg");
    check(open, "arket åpner seg (" + opener + ")");
    const yIn = await p.evaluate(() => scrollY);
    await p.keyboard.press("Escape"); await wait(1200);
    const y1 = await p.evaluate(() => scrollY);
    check(Math.abs(y1 - y0) < 4 && Math.abs(yIn - y0) < 4, `siden står stille bak arket og etter at det lukkes (${y0} → ${yIn} → ${y1})`);
    check(!(await p.$("#sheetbg")), "arket er borte etter Escape");
  } else check(false, "fant ingenting å åpne ark fra");
  // 4. News arrives while you're on another tab: the board grows above where you were, but you come back to the same rows.
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await tab("board"); await p.evaluate(() => window.scrollTo(0, 1400)); await wait(900);
  const b4 = await anchor(); await tab("teams");
  for (let k = 0; k < 3; k++) await fetch("http://localhost:9000/games/livexx/feed/zz" + k + ".json", { method: "PUT", body: JSON.stringify({ at: Date.now() + k, text: "Skumtoppene har en lang og fin sak nummer " + k + " som tar to linjer i avisa", emo: "🦊", dev: "other" }) });
  await wait(1800); await tab("board");
  const a4 = await anchor();
  check(a4.sel === b4.sel && Math.abs(a4.top - b4.top) < 40, `nye saker i avisa mens du var borte flytter ikke det du så på («${b4.sel}» ${b4.top} / «${a4.sel}» ${a4.top})`);
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
