const { chromium } = require("/opt/node-tools/node_modules/playwright");
const SITE = "http://localhost:8080/", DB = "http://localhost:9000";
const SHOTS = __dirname + "/shots/";
const errors = [], VW = +(process.env.VW || 390);
async function phone(browser, name, dpr = 1) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  const page = await ctx.newPage();
  page.on("console", m => { if (m.type() === "error") errors.push(name + ": " + m.text()); });
  page.on("pageerror", e => errors.push(name + " PAGEERROR: " + e.message));
  page.name = name; return page;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(p, n, full = false) { await wait(450);
  const ov = await p.evaluate(() => { const W = innerWidth, bad = []; document.querySelectorAll("body *").forEach(e => { const r = e.getBoundingClientRect(); if (r.right > W + 1 && r.width > 0 && getComputedStyle(e).position !== "fixed" && !e.classList.contains("floater")) !e.closest(".photorow,.hchips.wide") && bad.push(e.tagName + "." + e.className + " " + Math.round(r.right)); }); return { sw: document.documentElement.scrollWidth, W, vv: visualViewport.width, bad: bad.slice(0, 6) }; });
  if (ov.sw > VW || ov.W !== VW || ov.bad.length) console.log("OVERFLOW", n, JSON.stringify(ov)); 
  const hid = await p.evaluate(async () => { const y0 = scrollY; scrollTo(0, 1e6); await new Promise(r => setTimeout(r, 120)); const c = document.querySelector("#ctabar"); let out = [];
    if (c && !c.hidden && getComputedStyle(c).display !== "none" && c.innerHTML.trim()) { const q = c.getBoundingClientRect();
      document.querySelectorAll("button, a, input, select, textarea").forEach(e => { if (c.contains(e) || e.closest(".sheetbg,.toast,.tabs")) return; const r = e.getBoundingClientRect(); if (r.height && r.bottom > q.top + 2 && r.top < q.bottom && getComputedStyle(e).visibility !== "hidden") out.push((e.id || e.className || e.tagName) + " " + Math.round(r.bottom) + ">" + Math.round(q.top)); }); }
    scrollTo(0, y0); await new Promise(r => setTimeout(r, 350)); return out.slice(0, 4); });
  if (hid.length) console.log("UNDERCTA", n, JSON.stringify(hid));
  await p.screenshot({ path: SHOTS + n + ".png", fullPage: full }); }
async function join(p, team, emoIdx, names) {
  await p.fill("#in-tname", team);
  await p.locator("[data-emo]").nth(emoIdx).click();
  for (const n of names) { await p.fill("#in-pn", n); await p.click("#addpn"); }
  await p.click("#joinform button[type=submit]");
  await wait(300);
}
const tee = async p => { await new Promise(r => setTimeout(r, 1800)); const g = p.locator("#teego"); if (await g.count()) await g.click(); await new Promise(r => setTimeout(r, 350)); };
(async () => {
  await fetch(DB + "/__reset");
  const browser = await chromium.launch();
  const dpr = +(process.env.DPR || 1);
  const host = await phone(browser, "host", dpr), b = await phone(browser, "B", dpr), c = await phone(browser, "C", dpr);
  await host.goto(SITE); await shot(host, "01-home");
  await host.click("#new"); await host.fill("#in-area", "Grünerløkka, Oslo"); await shot(host, "02-create1");
  await host.click("#manual");
  for (const bar of ["Schouskjelleren", "Café Sara", "Bar Boca", "Tilt"]) { await host.fill("#in-newhole", bar); await host.click("#addhole button"); }
  await shot(host, "03-route");
  await host.click("#tonext"); await shot(host, "04-mode");
  await host.fill("#in-name", "Fredagsgolf på Løkka");
  await host.click("#start"); await wait(600);
  const code = await host.evaluate(() => location.hash.slice(3));
  console.log("code", code);
  await shot(host, "05-lobby-empty");
  await host.evaluate(() => window.scrollTo(0, 400)); await shot(host, "05b-lobby-join");
  await host.evaluate(() => window.scrollTo(0, 0));
  await join(host, "Bogeybanden", 1, ["Jens", "Ola"]);
  const photo = async (p, f) => { const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#teamphoto")]); await fc.setFiles(__dirname + "/" + f); await p.waitForSelector("#picuse"); await p.click("#picuse"); await wait(700); };
  await photo(host, "team1.jpg");
  await b.goto(SITE + "#g-" + code); await wait(500); await shot(b, "06-guest-lobby");
  await join(b, "Skumtoppene", 2, ["Kari", "Per", "Lise"]);
  await photo(b, "team2.jpg");
  await c.goto(SITE); await c.fill("#in-code", code.toUpperCase()); await c.click("#join button"); await wait(500);
  await join(c, "Hole in Wine", 5, ["Mia"]);
  await b.click("#ready"); await wait(400);
  console.log("READY", await b.evaluate(() => { const e = document.querySelector("#ready"), r = e.getBoundingClientRect(), cs = getComputedStyle(e); const q = document.querySelector("#ctabar").getBoundingClientRect(); return JSON.stringify([innerWidth, innerHeight, visualViewport.scale, [q.left, q.top, q.width, q.height], r.left, r.top, r.width, r.height, cs.transform, cs.fontSize, e.className, document.querySelector("#ctabar").className]); }));
  await host.click("[data-startin='30']"); await wait(900);
  console.log(await b.locator(".teetime .cdown").count() ? "✓ starttid vises for de andre lagene" : "✗ starttid vises ikke");
  await shot(host, "07-lobby-host", true); await shot(b, "08-lobby-guest-ready");
  await host.click("#startgame"); await wait(150); console.log((await host.locator("#startgame").textContent().catch(() => "")).includes("ikke klare") ? "✓ start ber om bekreftelse når lag ikke er klare" : "✗ ingen bekreftelse før start"); await host.click("#startgame"); await wait(250); await shot(b, "09-countdown");
  await wait(3800);
  await shot(b, "10-team-hole1");
  // B scores hole 1: everyone + (par), one birdie, a penalty
  const plus = async (p, k) => p.locator("[data-rs][data-d='1']").nth(k).click();
  const minus = async (p, k) => p.locator("[data-rs][data-d='-1']").nth(k).click();
  for (let k = 0; k < 3; k++) await plus(b, k);
  await minus(b, 0);
  { const [fc] = await Promise.all([b.waitForEvent("filechooser"), b.click("#holecam")]); await fc.setFiles(__dirname + "/team2.jpg"); await wait(700); }
  { const [fc] = await Promise.all([host.waitForEvent("filechooser"), host.click("#holecam")]); await fc.setFiles(__dirname + "/team1.jpg"); await wait(700); }
  await b.locator("[data-rpen]").nth(1).click(); await wait(300); await shot(b, "11-penalty-sheet");
  await b.locator("[data-pk]").first().click(); await wait(300);
  await b.locator("[data-rteamch]").click(); await wait(200);
  await shot(b, "12-team-scored", true);
  await b.evaluate(() => scrollTo(0, 0)); await b.click("#whoorders"); await wait(3200); await shot(b, "12b-who-orders"); console.log(/bestiller/.test(await b.locator("#slotsub").textContent()) ? "✓ hvem bestiller lander på en spiller" : "✗ hvem bestiller landet ikke"); await b.click("#sheetclose"); await wait(300);
  await b.click("#finish"); await wait(200); await shot(b, "13-golfterm"); await wait(1700); await shot(b, "13c-next-tee");
  await b.click("#teeundo"); await wait(500); console.log(/Tilbake på hull 1/.test(await b.locator("#toast").textContent()) && await b.locator("#finish").count() ? "✓ angreknappen tok laget tilbake til hull 1" : "✗ angreknappen virket ikke");
  await b.click("#finish"); await wait(1900); await b.click("#teego"); await wait(300);
  await host.click("[data-cheer='0']"); await wait(700); await shot(b, "13b-cheer-received");
  await wait(2500); await host.click("#hostcall"); await wait(900);
  console.log(/10 minutter/.test(await b.locator("#toast").textContent()) ? "✓ verten sa fra om 10 min" : "✗ 10-minutters beskjed kom ikke fram");
  await wait(1200); await shot(host, "14-host-toast");
  // play out everyone
  let turn = 0;
  for (const p of [host, b, c]) {
    for (let h = 0; h < 4; h++) {
      const n = await p.locator("[data-rs][data-d='1']").count();
      for (let k = 0; k < n; k++) { const v = await p.locator(".refrow .val > [aria-hidden]").nth(k).textContent(); if (v.trim() === "–") await plus(p, k); }
      if ((turn++ % 3) === 0 && +(await p.locator(".refrow .val > [aria-hidden]").first().textContent()) > 1) await minus(p, 0);
      const fin = p.locator("#finish"); if (!(await fin.count())) break;
      await fin.click(); await wait(500); await tee(p);
    }
  }
  await wait(900); if (await c.locator("#vgnow").count()) { await c.click("#vgnow"); await wait(400); } await shot(c, "15a-drumroll");
  await wait(2000); await shot(c, "15b-third"); await c.click(".ceremony"); await wait(500); await shot(c, "15-ceremony");
  await c.click("#cerclose"); await wait(300);
  for (const p of [host, b]) await p.click("#vgnow", { timeout: 3000 }).catch(() => {}); await wait(800);
  await host.click("#cerclose", { timeout: 6000 }).catch(() => {}); await wait(400);
  for (const p of [b]) await p.click("#cerclose", { timeout: 6000 }).catch(() => {});
  await host.click("[data-tab=board]"); await wait(800); await shot(host, "16-board-done", true);
  console.log((await host.locator(".polaroid").count()) === 2 ? "✓ albumet har to bilder" : "✗ albumet: " + await host.locator(".polaroid").count());
  await host.locator(".polaroid").first().click(); await wait(400); await shot(host, "16d-album-pic");
  await host.click("#sheetclose"); await wait(300);
  await host.evaluate(() => window.scrollTo(0, 0)); await host.click("#shareresult"); await wait(1500); await shot(host, "16b-share-sheet");
  const txt = await host.evaluate(() => resultText(data.G));
  console.log(/🥇/.test(txt) && /Kveldens titler/.test(txt) ? "✓ resultatet som tekst" : "✗ resultattekst: " + txt);
  const png = await host.evaluate(async () => (await resultCanvas(data.G)).toDataURL("image/png"));
  require("fs").writeFileSync(SHOTS + "16c-result.png", Buffer.from(png.split(",")[1], "base64"));
  await host.click("#sheetclose");
  // voting
  await b.click("[data-tab=board]"); await wait(400);
  await b.locator("[data-vote='0']").first().click(); await wait(300);
  await c.click("[data-tab=board]"); await wait(400);
  await c.locator("[data-vote='0']").first().click(); await wait(800);
  await host.evaluate(() => document.querySelector(".award")?.scrollIntoView()); await shot(host, "17-awards");
  await b.click("[data-tab=route]"); await wait(600); await shot(b, "18-route", true);
  await b.click("[data-tab=teams]"); await wait(400); await shot(b, "19-teams");
  await c.click("[data-tab=board]"); await wait(400); await c.click("#rematch"); await wait(600); await shot(c, "20-rematch");
  { const r = await c.evaluate(() => [view.name, draft?.step, draft?.holes.length, draft?.holes.some(h => h.challenge), draft?.name]);
    console.log(r[0] === "create" && r[1] === 2 && r[2] > 0 && r[3] && /^Revansj/.test(r[4]) ? "✓ revansj åpner samme rute" : "✗ revansj: " + JSON.stringify(r)); }
  await c.click("#tonext"); await wait(400); await c.click("#start"); await wait(1500);
  await host.click("[data-tab=board]"); await wait(800); await host.evaluate(() => scrollTo(0, 0)); await shot(host, "20b-rematch-banner");
  console.log(await host.locator("#gorematch").count() && !(await host.locator("#rematch").count()) ? "✓ de andre ser revansjen på tavla" : "✗ revansj-banneret mangler");
  await host.click("#gorematch"); await wait(1200); console.log(await host.evaluate(() => view.gid) !== code ? "✓ bli med i revansjen" : "✗ ble ikke med i revansjen");
  await shot(host, "20c-rematch-join");
  { const v = await host.locator("#in-tname").inputValue().catch(() => ""), n = await host.locator(".prenote").count(), cv = await c.locator("#in-tname").inputValue().catch(() => "");
    console.log(v && n && cv ? `✓ revansjen fyller inn laget (${v} / ${cv})` : `✗ revansj-utfylling: ${JSON.stringify([v, n, cv])}`); }
  { const pv = await host.evaluate(() => data.G.meta.prev);
    console.log(Array.isArray(pv) && pv.length >= 2 && pv.every(x => typeof x.n === "string" && Number.isFinite(x.v)) ? `✓ revansjen husker forrige resultat (${pv.length} lag)` : "✗ forrige resultat mangler: " + JSON.stringify(pv)); }
  console.log("DB:", JSON.stringify(JSON.parse(await (await fetch(DB + "/__dump")).text()).games[code].meta.status));
  console.log("errors:", errors.length ? errors.join("\n") : "none");
  await browser.close();
})().catch(e => { console.error(e); console.log("errors:", errors.join("\n")); process.exit(1); });
