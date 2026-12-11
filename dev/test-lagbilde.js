// «Beste lagbilde» from end to end on a 320 px phone: photo row, the big sheet, the vote, the award, the ceremony and the shared picture.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
// Anything visible that is wider than the phone, or text cut short without an ellipsis meant for it.
const cut = p => p.evaluate(() => {
  const out = [], W = innerWidth;
  for (const el of document.querySelectorAll("#app *, .bsheet *, .ceremony *")) {
    const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).visibility === "hidden") continue;
    if (r.right > W + 1 && !el.closest(".photorow, .hscroll, [class*=scroll]")) out.push("bred: " + (el.className || el.tagName) + " " + Math.round(r.right));
    const cs = getComputedStyle(el);
    if (!el.closest(".sr-only") && el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== "visible" && cs.textOverflow !== "ellipsis" && !cs.webkitLineClamp?.match(/\d/)) out.push("kuttet: " + (el.className || el.tagName) + " «" + el.textContent.trim().slice(0, 30) + "»");
  }
  return [...new Set(out)].slice(0, 6);
});
(async () => {
  const b = await chromium.launch();
  const page = async (gid, team, dev = "hostdev1") => {
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t, d]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", JSON.stringify(d)); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team, dev]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; }); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return p;
  };
  const shot = async (p, n) => { if (SHOT) await p.screenshot({ path: `${SHOT}/${n}.png` }); };
  const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
  const holes = [["Tilt", 3], ["Boca", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const T = { t1: ["Bogeybanden", "🐸", [2, 2], "#c84"], t2: ["Skumtoppene med veldig langt navn", "🦊", [3, 2], "#48c"], t3: ["Hole in Wine", "🐝", [3, 3], "#8c4"] }, teams = {}, players = {};
  for (const [tid, [name, emoji, sc, c]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 2, done: true, photo: ph(c) }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { ...sc }, joinedAt: 1 }; }
  const meta = { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, endedAt: Date.now(), current: 1, host: "hostdev1", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "" }, { title: "Beste lagbilde", bonus: 2, winner: "" }] };
  await put("games/lbildx", { meta, teams, players });
  // 1. Board on a done night, team t1: the photo row and the call to vote.
  let p = await page("lbildx", "t1", "devlb1"); await p.evaluate(() => localStorage.setItem("pubgolf.cer.lbildx", "true")); await p.reload(); await wait(1500);
  await p.click('[data-tab="board"]').catch(() => {}); await wait(900);
  const row = p.locator(".photorow").first(); await row.scrollIntoViewIfNeeded().catch(() => {}); await wait(700); await shot(p, "1-row");
  let c = await cut(p); check(!c.length, "tavla med bilderekka: ingenting kuttet eller for bredt " + c.join(" | "));
  // 2. The big sheet for the long-named team.
  await p.click('figure[data-picview][data-t="t2"]'); await wait(900); await shot(p, "2-sheet");
  c = await cut(p); check(!c.length, "bildearket: ingenting kuttet " + c.join(" | "));
  const vb = await p.locator("#picvote").boundingBox();
  check(vb && vb.y + vb.height <= 640 && vb.x >= 0 && vb.x + vb.width <= 320, "stemmeknappen i arket er synlig uten å rulle");
  await p.click("#picvote"); await wait(1200); await shot(p, "3-voted");
  const spill = await p.evaluate(() => [...document.querySelectorAll(".awin")].some(a => a.getBoundingClientRect().right > a.parentElement.getBoundingClientRect().right + 1));
  check(!spill, "«leder med 1 stemme · −2 slag» holder seg inne i kortet (v455)");
  c = await cut(p); check(!c.length, "etter stemmen: ingenting kuttet " + c.join(" | "));
  // 3. Everyone votes for t2: the award names the long team without cutting it.
  await put("games/lbildx/votes", { t1: { 1: "t2", 0: "t3" }, t2: { 1: "t3", 0: "t3" }, t3: { 1: "t2", 0: "t2" } });
  await wait(1500); await p.evaluate(() => document.getElementById("awardsec")?.scrollIntoView()); await wait(800); await shot(p, "4-award");
  c = await cut(p); check(!c.length, "kåringen med langt lagnavn: ingenting kuttet " + c.join(" | "));
  // 4. The ceremony on a fresh phone, through the «Beste lagbilde» moment.
  const q = await page("lbildx", "t3", "devlb3"); let saw = false;
  for (let k = 0; k < 40 && await q.$(".ceremony"); k++) {
    if (/lagbilde/i.test(await q.locator(".ceremony").innerText().catch(() => ""))) { if (!saw) { await wait(900); await shot(q, "5-cer"); c = await cut(q); check(!c.length, "premieutdelingen, lagbildet: ingenting kuttet " + c.join(" | ")); } saw = true; }
    await q.locator(".ceremony").click({ force: true, position: { x: 160, y: 400 } }).catch(() => {}); await wait(700);
  }
  check(saw, "premieutdelingen viser «Beste lagbilde»");
  // 5. The shared picture: render it, save a copy, and check the photo award and the long name are on it.
  const res = await q.evaluate(async () => { const out = []; const o = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...a) { out.push([String(t), Math.round(this.measureText(String(t)).width), Math.round(x), this.textAlign, this.getTransform().isIdentity]); return o.call(this, t, x, y, ...a); }; const c = await resultCanvas(data.G); CanvasRenderingContext2D.prototype.fillText = o; return { out, url: c.toDataURL("image/png") }; });
  if (SHOT) require("fs").writeFileSync(SHOT + "/6-canvas.png", Buffer.from(res.url.split(",")[1], "base64"));
  const txt = res.out.map(r => r[0]).join(" | ");
  check(/lagbilde/i.test(txt), "resultatbildet nevner «Beste lagbilde»");
  const wide = res.out.filter(([t, w, x, al, flat]) => { if (!flat) return false; const l = al === "center" ? x - w / 2 : al === "right" || al === "end" ? x - w : x; return l < 0 || l + w > 1080; });
  check(!wide.length, "ingen tekst går utenfor resultatbildet " + wide.map(r => r[0]).join(", "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
