// Julemodus from setup to the prize-giving on 360 px: Christmas challenges, Christmas awards next to «Beste lagbilde», «Juleutgave», «JULEMESTER» and the shared picture.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await fetch(DB + "/__reset");
  const b = await chromium.launch();
  const mk = async (dev, extra) => { const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([d, x]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); for (const [k, v] of Object.entries(x || {})) localStorage.setItem(k, v); }, [dev, extra]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); return p; };
  const shot = async (p, n) => { if (SHOT) await p.screenshot({ path: `${SHOT}/${n}.png` }); };
  // Setup with julemodus.
  const h = await mk("juldev"); await h.goto(SITE); await wait(700);
  await h.click("#new"); await h.fill("#in-area", "Grünerløkka, Oslo"); await h.click("#manual"); await wait(500);
  for (const bar of ["Schouskjelleren", "Café Sara", "Bar Boca"]) { await h.fill("#in-newhole", bar); await h.click("#addhole button"); }
  await h.click("#tonext"); await wait(600); await h.click("#jul"); await wait(800); await shot(h, "j1-oppsett");
  check(await h.getAttribute("#jul", "aria-pressed") === "true", "julemodus slås på i oppsettet");
  const setupTxt = await h.innerText("#app");
  check(/Beste lagbilde/.test(setupTxt), "«Beste lagbilde» står fortsatt i kåringene med julemodus");
  await h.click("#start"); await wait(900);
  const gid = await h.evaluate(() => location.hash.slice(3));
  const g0 = await (await fetch(`${DB}/games/${gid}.json`)).json();
  check(g0.meta.jul === true, "runden er lagret med julemodus");
  check((g0.meta.awards || []).some(a => /bilde/i.test(a.title)), "kåringene har «Beste lagbilde» med julemodus: " + (g0.meta.awards || []).map(a => a.title).join(", "));
  const chs = (g0.meta.holes || []).map(x => x.challenge?.text || "").filter(Boolean);
  const julSet = await h.evaluate(() => [...JUL_CHALLENGES.bar, ...JUL_CHALLENGES.vei]), nJul = chs.filter(t => julSet.includes(t)).length;
  check(chs.length === 3 && nJul >= 2, `minst to av tre utfordringer er juleutfordringer (${nJul} av ${chs.length}) (v464)`);
  check(new Set(chs).size === chs.length, "ingen utfordring gjentas");
  // Night done with two teams and photos.
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
  const n = g0.meta.holes.length, sc = v => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, v]));
  await put(`games/${gid}/teams`, { t1: { name: "Nissebanden", emoji: "🐸", hole: n - 1, done: true, joinedAt: 1, photo: ph("#c33") }, t2: { name: "Gløggkameratene", emoji: "🦊", hole: n - 1, done: true, joinedAt: 2, photo: ph("#3a3") } });
  await put(`games/${gid}/players`, { p1: { name: "Jens", tid: "t1", scores: sc(2), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc(3), joinedAt: 2 } });
  await put(`games/${gid}/meta/status`, "live"); await put(`games/${gid}/meta/startedAt`, Date.now() - 3600e3);
  await put(`games/${gid}/feed/zz${Date.now()}`, { at: Date.now(), text: "Nissebanden er i mål", emo: "🏁", team: "t1" });
  const r = await mk("juldev3", { ["pubgolf.team." + gid]: '"t1"' }); await r.goto(SITE + "#g-" + gid); await wait(1400);
  await r.click('[data-tab="board"]').catch(() => {}); await wait(800);
  check(await r.evaluate(() => /Juleutgave/i.test(document.querySelector(".masthead")?.innerText || "")), "avisa heter «Juleutgave»");
  await put(`games/${gid}/meta/status`, "done"); await put(`games/${gid}/meta/endedAt`, Date.now() - 16 * 60000); // v627: past the wait for award votes
  const q = await mk("juldev2", { ["pubgolf.team." + gid]: '"t2"' }); await q.goto(SITE + "#g-" + gid); await wait(1500); await shot(q, "j2-cer");
  for (let k = 0; k < 30 && !(await q.$("#cerclose")); k++) { await q.locator(".ceremony").click({ force: true, position: { x: 180, y: 420 } }).catch(() => {}); await wait(400); }
  await wait(800); await shot(q, "j2b-vinner");
  check(/JULEMESTER/i.test(await q.locator(".ceremony").innerText().catch(() => "")), "premieutdelingen sier «JULEMESTER»");
  await q.click("#cerclose"); await wait(900);
  const board = await q.innerText("#app"); await shot(q, "j3-tavle");
  const fill = await q.evaluate(async () => { const out = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { out.push(String(t)); return o.call(this, t, ...a); }; const c = await resultCanvas(data.G); CanvasRenderingContext2D.prototype.fillText = o; return { t: out.join(" | "), url: c.toDataURL() }; });
  if (SHOT) require("fs").writeFileSync(SHOT + "/j4-bilde.png", Buffer.from(fill.url.split(",")[1], "base64"));
  const flat = fill.t.replace(/ \| /g, ""); check(/🎄/.test(flat) && /JULEMESTER/i.test(flat), "resultatbildet har juletrær og «KVELDENS JULEMESTER»");
  check(/Julepubgolf/.test(flat), "en runde uten navn heter «Julepubgolf» med dato, også på resultatbildet (v464)");
  await b.close(); process.exit(fails ? 1 : 0);
})();
