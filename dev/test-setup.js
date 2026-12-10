// The host's setup on a 320 px phone: every step fits, and no placeholder is cut short.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const probe = p => p.evaluate(() => {
  const out = [], W = innerWidth, cx = document.createElement("canvas").getContext("2d");
  for (const el of document.querySelectorAll("input[placeholder], textarea[placeholder]")) {
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    const cs = getComputedStyle(el); cx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (cx.measureText(el.placeholder).width > room + 1) out.push(`plassholder «${el.placeholder}» (${Math.round(cx.measureText(el.placeholder).width)} > ${Math.round(room)})`);
  }
  for (const el of document.querySelectorAll("#app *")) { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 1 && getComputedStyle(el).position !== "fixed") out.push("bred: " + (el.id || el.className)); }
  return [...new Set(out)].slice(0, 5);
});
(async () => {
  await fetch(DB + "/__reset");
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE); await wait(800);
  let r = await probe(p); check(!r.length, "forsiden " + r.join(" | "));
  await p.click("#new"); await wait(600); r = await probe(p); check(!r.length, "hvor skal dere spille " + r.join(" | "));
  const pr = await p.$$eval(".price", b => b.map(e => Math.round(e.getBoundingClientRect().width)));
  check(pr.length === 3 && pr[2] > pr[0] * 1.5, `«Egal» får hele raden i stedet for å stå alene (${pr.join("/")}) (v456)`);
  await p.fill("#in-area", "Grünerløkka, Oslo"); await p.click("#manual"); await wait(600);
  for (const bar of ["Schouskjelleren", "Café Sara", "Bar Boca"]) { await p.fill("#in-newhole", bar); await p.click("#addhole button"); }
  await wait(500); r = await probe(p); check(!r.length, "ruta " + r.join(" | "));
  await p.click("#tonext"); await wait(700); r = await probe(p); check(!r.length, "spillemåte og kåringer " + r.join(" | "));
  check(/Beste lagbilde/.test(await p.innerText("#app")), "«Beste lagbilde» står i oppsettet");
  await p.click("#start"); await wait(900); r = await probe(p); check(!r.length, "lobbyen med «Lag ditt lag» " + r.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
