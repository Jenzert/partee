// «Bli med»-feltet med VoiceOver og stor tekst: en for kort kode merker feltet som ugyldig og knytter feilen til feltet, feilen forsvinner når man skriver, og tenke-emojien i meldingen leses ikke opp.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.append(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1200);
    await p.fill("#in-code", "liv"); await p.click("#join button[type=submit]"); await wait(400);
    const r = await p.evaluate(() => { const i = document.querySelector("#in-code"), d = document.getElementById(i.getAttribute("aria-describedby") || "x"), f = document.querySelector("#join"), W = innerWidth;
      return { inv: i.getAttribute("aria-invalid"), desc: d?.textContent || "", focus: document.activeElement === i, ac: i.getAttribute("autocorrect"), temo: document.querySelector("#toast .temo")?.getAttribute("aria-hidden"),
        out: [...f.querySelectorAll("*")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).length }; });
    check(!r.out, `${z} %: kodefeltet og knappen holder seg inne på skjermen`);
    if (z === 100) {
      check(r.inv === "true" && r.focus, "for kort kode: feltet er merket ugyldig og har fokus");
      check(r.desc === "Mangler 2 bokstaver. Koden har fem.", "feilen er knyttet til feltet, så VoiceOver leser den med feltet");
      check(r.temo === "true", "tenke-emojien i meldingen leses ikke opp");
      check(r.ac === "off", "iPhone retter ikke koden til et ord");
      await p.fill("#in-code", "livx"); await p.locator("#in-code").dispatchEvent("input");
      const c = await p.evaluate(() => [document.querySelector("#in-code").hasAttribute("aria-invalid"), document.getElementById("joinerr").textContent]);
      check(!c[0] && c[1] === "", "når man skriver videre, er feilen borte");
    }
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
