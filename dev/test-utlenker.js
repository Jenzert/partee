// iOS-appen: lenker ut av appen (kart, vei, personvern) har target=_blank og https, så Capacitor sender dem til Safari/Kart
// i stedet for å låse appen i en nettside. Uten navigator.share og utklippstavle gir «Del lenken» tekst å kopiere,
// og «Del resultatet som bilde» viser bildet med «trykk lenge» i stedet for en nedlastingslenke som ikke virker i appen.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) }), wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 59.9139, 10.7522], ["Boca", 59.9156, 10.758], ["Kniven", 59.9172, 10.7611]].map(([name, lat, lon]) => ({ name, lat, lon, drink: "Pils", par: 3 }));
  const g = st => ({ meta: { name: "Runden", createdAt: Date.now(), holes, mode: "teams", status: st, startedAt: Date.now() - 3600e3, host: "hostdev" }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: st === "done" ? 3 : 1, done: st === "done" }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2, ready: true, hole: st === "done" ? 3 : 1, done: st === "done" } }, players: { p1: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: st === "done" ? { 0: 3, 1: 3, 2: 3 } : { 0: 3 }, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", team: "Skumtoppene", scores: st === "done" ? { 0: 2, 1: 3, 2: 3 } : { 0: 2 }, joinedAt: 1 } } });
  await put("games/utlx", g("live"));
  const b = await chromium.launch(), W = +(process.env.VW || 360);
  const ctx = await b.newContext({ viewport: { width: W, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => {
    localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.utlx", '"t1"'); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.cer.utlx", "true");
    window.Capacitor = { isNativePlatform: () => true };
    delete Navigator.prototype.share; delete Navigator.prototype.canShare; Object.defineProperty(navigator, "share", { value: undefined }); Object.defineProperty(navigator, "canShare", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("nei")) } });
  });
  const p = await ctx.newPage();
  const links = () => p.evaluate(() => [...document.querySelectorAll("a[href]")].filter(a => !a.href.startsWith("blob:") && !a.href.startsWith("data:") && !a.getAttribute("href").startsWith("#")).map(a => ({ h: a.href, t: a.target, txt: a.innerText.trim().slice(0, 20) })));
  const all = [];
  await p.goto("http://localhost:8080/"); await wait(1200); all.push(...await links());
  ok(all.some(l => /personvern\.html$/.test(l.h)), "forsiden har lenke til personvern");
  await p.goto("http://localhost:8080/#g-utlx"); await p.reload(); await wait(2000);
  for (const t of ["team", "route", "board", "teams"]) { await p.click(`[data-tab="${t}"]`).catch(() => {}); await wait(900); all.push(...await links()); }
  const ext = all.filter(l => !l.h.startsWith("http://localhost:8080"));
  ok(ext.length >= 3, `fant ${ext.length} lenker ut av appen (kart, vei, personvern)`);
  const bad = ext.filter(l => l.t !== "_blank" || !l.h.startsWith("https://"));
  ok(!bad.length, bad.length ? "disse åpnes inni appen: " + JSON.stringify(bad.slice(0, 3)) : "alle åpnes utenfor appen (target=_blank, https)");
  await p.evaluate(() => shareGame(data.G.gid, data.G.meta.name, data.G.meta)); await wait(700);
  const inv = await p.evaluate(() => document.querySelector(".invtext")?.value || "");
  ok(/Kode: UTLX/.test(inv) && /https:\/\/jenzert\.github\.io\/partee\/#g-utlx/.test(inv), "«Del lenken» uten deling og utklipp gir invitasjonen med nettadressen å kopiere");
  await p.keyboard.press("Escape"); await wait(500);
  await put("games/utlx", g("done")); await wait(1500);
  await p.evaluate(() => shareResult(data.G)); await wait(2500);
  const sh = await p.evaluate(() => ({ img: !!document.querySelector(".bsheet .resultimg"), dl: !!document.querySelector("#dlpng"), txt: document.querySelector(".bsheet")?.innerText || "" }));
  ok(sh.img && !sh.dl && /Trykk lenge på bildet/.test(sh.txt), "«Del resultatet som bilde» viser bildet og sier «trykk lenge», uten død nedlastingslenke");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
