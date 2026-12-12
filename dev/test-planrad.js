// «Ny runde», steg 2 (legg inn barene selv): antallet hull fra steg 1 står som tomme felt. Hver bar fyller neste felt med nummeret sitt og en liten sprett, feltet sier «Bar nr. 4», og 18 hull får plass på 320 px. Sprett bare uten redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (rm, W = 375, z = 100) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1100); await p.click("#new"); await wait(500); return [ctx, p]; };
  const st = p => p.evaluate(() => { const r = document.querySelector(".planrow"); if (!r) return null; const s = [...r.querySelectorAll(".plslots i")];
    return { n: s.length, on: s.filter(i => i.classList.contains("on")).length, nums: s.filter(i => i.classList.contains("on")).map(i => i.textContent).join(","), extra: s.filter(i => i.classList.contains("extra")).length, label: r.getAttribute("aria-label"), txt: r.querySelector("small").textContent,
      ph: document.getElementById("in-newhole")?.placeholder, pop: (s.find(i => i.classList.contains("pop")) ? getComputedStyle(s.find(i => i.classList.contains("pop"))).animationName : "nopop"), right: Math.max(...s.map(i => i.getBoundingClientRect().right), r.querySelector("small").getBoundingClientRect().right), sw: document.documentElement.scrollWidth, minw: Math.min(...s.map(i => i.getBoundingClientRect().width)), clipped: s.filter(i => i.textContent && parseFloat(getComputedStyle(i).fontSize) > 0 && i.scrollWidth > i.clientWidth + 1).length }; });
  const add = async (p, n) => { await p.fill("#in-newhole", n); await p.press("#in-newhole", "Enter"); await wait(60); };
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    const [ctx, p] = await open(rm); await p.click("#manual"); await wait(500);
    let r = await st(p);
    check(r && r.n === 9 && r.on === 0 && r.txt === "0 av 9 barer" && r.label === "0 av 9 barer lagt inn", `${tg}: ni tomme felt og «0 av 9 barer»`);
    check(r && r.ph === "Bar nr. 1", `${tg}: feltet sier «Bar nr. 1»`);
    check(await p.evaluate(() => /Dere valgte 9 hull/.test(document.querySelector(".emptycard")?.textContent || "")), `${tg}: tomkortet minner om at dere valgte 9 hull`);
    for (const n of ["Tilt", "Boca", "Kniven"]) await add(p, n);
    r = await st(p);
    check(r.clipped === 0 && r.on === 3 && r.nums === "1,2,3" && r.txt === "3 av 9 barer" && r.label === "3 av 9 barer lagt inn", `${tg}: tre barer fyller tre felt med nummer (${r.nums})`);
    check(r.ph === "Bar nr. 4", `${tg}: feltet sier nå «Bar nr. 4»`);
    check(rm === "reduce" ? r.pop === "nopop" : r.pop === "plpop", `${tg}: ${rm === "reduce" ? "ingen sprett" : "det nye feltet spretter inn"} (${r.pop})`);
    await wait(800); await p.evaluate(() => rerender()); r = await st(p); check(r.pop === "nopop", `${tg}: sprett spilles ikke om igjen ved ny tegning`);
    for (const n of ["A", "B", "C", "D", "E", "F", "G"]) await add(p, n);
    r = await st(p);
    check(r.n === 10 && r.on === 10 && r.extra === 1 && r.txt === "Alle 9 er med (+1)" && r.label === "Alle 9 er med (+1)", `${tg}: ti barer: «${r.txt}» med ett ekstra felt i gull`);
    check(r.ph === "Legg til en bar", `${tg}: feltet sier «Legg til en bar» når planen er full`);
    if (rm === "reduce") { const snap = await p.locator(".planrow").ariaSnapshot(); check(/img "Alle 9 er med \(\+1\)"/.test(snap) && !/\b10\b/.test(snap.replace("(+1)", "")), "skjermleser får én setning, ikke ti tall"); }
    await ctx.close();
  }
  // 18 holes on 320 px, and with big text
  for (const z of [100, 200]) {
    const [ctx, p] = await open("reduce", 320, z); for (let i = 0; i < 9; i++) await p.click("#cplus"); await wait(200); await p.click("#manual"); await wait(500);
    const r = await st(p); check(r && r.n === 18 && r.right <= 320 && r.sw <= 320 && r.minw >= 6, `320 px, ${z} %: 18 felt og teksten får plass (smaleste ${r && r.minw.toFixed(1)} px)`);
    for (let i = 0; i < 12; i++) await add(p, "Bar " + i); const r2 = await st(p); check(r2.on === 12 && r2.clipped === 0, `320 px, ${z} %: ingen tall blir kuttet i smale felt`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
