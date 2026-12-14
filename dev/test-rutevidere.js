// Oppsett, ruta: knappen nederst sier hva «videre» betyr. Med færre barer enn antall hull dere valgte står det «Videre med 3 av 4 barer», så ingen blir overrasket av en kortere kveld. Når siste planlagte bar er lagt inn, blir den «Ser bra ut» og spretter én gang, men står stille med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1000);
    await p.click("#new"); await wait(500);
    for (let k = 0; k < 5; k++) { await p.click("#cminus"); await wait(80); } // 9 → 4 holes
    await p.fill("#in-area", "Grünerløkka, Oslo"); await p.click("#manual"); await wait(500);
    const cta = () => p.evaluate(() => { const b = document.getElementById("tonext"); return { t: b.textContent.trim(), dis: b.disabled, full: b.classList.contains("ctafull"), anim: getComputedStyle(b).animationName }; });
    let r = await cta(); check(r.dis && r.t === "Legg til minst én bar", `${tg}: uten barer: «Legg til minst én bar» (${r.t})`);
    const add = async n => { await p.fill("#in-newhole", n); await p.click("#addhole button"); await wait(350); };
    await add("Schouskjelleren"); r = await cta(); check(!r.dis && r.t === "Videre med 1 av 4 barer", `${tg}: én bar: «Videre med 1 av 4 barer» (${r.t})`);
    await add("Café Sara"); await add("Bar Boca"); r = await cta(); check(r.t === "Videre med 3 av 4 barer" && !r.full, `${tg}: tre barer (${r.t})`);
    await add("Tilt"); r = await cta();
    check(r.t === "Ser bra ut", `${tg}: alle fire: «Ser bra ut» (${r.t})`);
    check(rm === "reduce" ? r.anim === "none" : r.full && r.anim === "ctafull", `${tg}: knappen ${rm === "reduce" ? "står stille" : "spretter"} (${r.anim})`);
    await wait(1000); await add("Lorry"); r = await cta(); check(r.t === "Ser bra ut" && !r.full, `${tg}: en ekstra bar: fortsatt «Ser bra ut», ingen ny sprett`);
    await p.click("#tonext"); await wait(500); check(await p.evaluate(() => !document.getElementById("in-newhole")), `${tg}: knappen går videre`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
