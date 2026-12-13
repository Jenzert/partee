// Når nettet kommer tilbake etter et ekte brudd: varselet blir grønt og sier «Tilbake på nett», så «Alt er sendt ✓» når køen er tom, og glir bort. Et kort blink lukker det bare. Faller nettet igjen, står «Mistet nettet» som før. Ingen glidning med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.livexx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-livexx"); await wait(1500);
    const pill = () => p.evaluate(() => { const e = document.getElementById("netpill"); return { hidden: e.hidden, b: e.querySelector("b").textContent, s: e.querySelector("span").textContent, back: e.classList.contains("back"), sent: e.classList.contains("sent"), anim: getComputedStyle(e).animationName, bg: getComputedStyle(e).backgroundColor, q: Object.keys(JSON.parse(localStorage.getItem("pubgolf.outbox") || "{}")).length }; });
    // 1. A real outage with something to send.
    await ctx.setOffline(true); await p.locator(".stepper button:last-child").first().click(); await wait(400);
    let r = await pill(); check(!r.hidden && r.b === "Mistet nettet" && !r.back && r.q > 0, `${tg}: uten nett står «Mistet nettet» og slurken venter (${r.q} i kø)`);
    const offBg = r.bg; await wait(4800);
    await ctx.setOffline(false);
    const seen = []; for (let i = 0; i < 30; i++) { seen.push(await pill()); if (seen[seen.length - 1].hidden) break; await wait(150); }
    const back = seen.find(x => x.back);
    check(back && back.b === "Tilbake på nett" && back.bg !== offBg, `${tg}: varselet blir grønt og sier «Tilbake på nett»`);
    check(seen.some(x => x.sent && x.s === "Alt er sendt ✓" && x.q === 0), `${tg}: når køen er tom står «Alt er sendt ✓»`);
    check(!seen.some(x => x.sent && x.q > 0), `${tg}: «Alt er sendt» kommer ikke før alt faktisk er sendt`);
    const leaving = seen.find(x => x.anim === "netout");
    check(rm === "reduce" ? !leaving : !!leaving, `${tg}: varselet ${rm === "reduce" ? "forsvinner uten å gli" : "glir bort"}`);
    check(seen[seen.length - 1].hidden, `${tg}: varselet er borte etterpå`);
    // 2. Down again while it says «Tilbake»: back to the warning.
    await ctx.setOffline(true); await p.locator(".stepper button:last-child").first().click(); await wait(4500);
    await ctx.setOffline(false); await wait(200); await ctx.setOffline(true); await p.locator(".stepper button:last-child").first().click(); await wait(600);
    r = await pill(); check(!r.hidden && r.b === "Mistet nettet" && !r.back && !r.sent, `${tg}: faller nettet igjen, står «Mistet nettet» som før`);
    await ctx.setOffline(false); await wait(3500);
    // 3. A short blip: just closes.
    await ctx.setOffline(true); await p.locator(".stepper button:last-child").first().click(); await wait(800); await ctx.setOffline(false); await wait(400);
    r = await pill(); check(r.hidden || !r.back, `${tg}: et kort blink lukker bare varselet`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
