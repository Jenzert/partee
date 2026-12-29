// v618 with v634: «Spill … igjen» on the home screen, days after a theme-pack round. The host who owns the pack gets it back with
// the same name in the challenges; a phone that does not own it gets the same bars with the ordinary challenges and no name.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/";
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let bad = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) bad++; };
(async () => {
  const D = 864e5, now = Date.now(), gid = "pakkig1";
  const holes = ["Schouskjelleren", "Café Sara", "Bar Boca", "Tilt"].map((name, i) => ({ name, drink: "Pils 0,5", par: 3, challenge: { type: i % 2 ? "vei" : "bar", text: "Kari holder en tale til seg selv om ti år. Ett minutt, ingen pauser." } }));
  await put(`games/${gid}`, null);
  await put(`games/${gid}/meta`, { name: "Utdrikningslaget til Kari", pack: "utdrikning", packWho: "Kari", area: "Grünerløkka", holes, current: 3, createdAt: now - 3 * D - 4 * 3600e3, mode: "teams", status: "done", host: "me1", endedAt: now - 3 * D,
    awards: [{ title: "Beste lagnavn", bonus: 2, winner: "" }, { title: "Beste tale til Kari", bonus: 2, winner: "" }] });
  for (const [tid, n, e] of [["t1", "Brudefølget", "🐸"], ["t2", "Forloverne", "🦊"]]) {
    await put(`games/${gid}/teams/${tid}`, { name: n, emoji: e, hole: 4, done: true, ready: true, joinedAt: now - 3 * D });
    await put(`games/${gid}/players/${tid}p0`, { name: tid === "t1" ? "Ola" : "Kari", tid, team: n, scores: { 0: 3, 1: 2, 2: 3, 3: 3 }, joinedAt: now - 3 * D });
    await put(`games/${gid}/votes/${tid}`, { 0: tid === "t1" ? "t2" : "t1", 1: tid === "t1" ? "t2" : "t1" });
  }
  const row = { id: gid, name: "Utdrikningslaget til Kari", area: "Grünerløkka", n: 4, createdAt: now - 3 * D - 4 * 3600e3, mode: "teams", st: "done", win: "🐸 Brudefølget", pl: 2, of: 2 };
  const b = await chromium.launch();
  const run = async (packs, label) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([m, packs, gid]) => { if (location.protocol === "about:" || sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1");
      localStorage.clear(); localStorage.setItem("pubgolf.dev", '"me1"'); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + gid, '"t2"');
      localStorage.setItem("pubgolf.mine", JSON.stringify([m])); if (packs) localStorage.setItem("pubgolf.packs", JSON.stringify(packs)); }, [row, packs, gid]);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); bad++; });
    await p.goto(SITE); await p.waitForTimeout(1200);
    const ag = await p.evaluate(() => document.querySelector(".againcard")?.innerText || "");
    ok(/Utdrikningslaget til Kari/.test(ag), `${label}: forsiden tilbyr å spille runden igjen («${ag.replace(/\n/g, " / ")}»)`);
    await p.click(".againcard"); await p.waitForTimeout(1600);
    await p.click("#gorematch, #rematch"); await p.waitForTimeout(1200);
    const d = await p.evaluate(() => draft && { pack: draft.pack || null, who: draft.who || "", PACK, ch: draft.holes.map(h => h.challenge?.text || ""), n: draft.holes.length });
    await ctx.close(); return d;
  };
  let d = await run(["utdrikning"], "verten med pakken");
  ok(d && d.n === 4 && d.pack === "utdrikning" && d.who === "Kari" && d.PACK === "utdrikning", "verten med pakken får pakken og navnet tilbake");
  ok(d && d.ch.some(t => /Kari/.test(t)) && d.ch.every(t => !/\{N\}/.test(t)), "og nye utfordringer fra pakken med Kari i");
  d = await run(null, "vert uten pakken");
  ok(d && d.n === 4 && !d.pack && !d.who && !d.PACK, "en vert uten pakken får samme barer, men ingen pakke og intet navn");
  ok(d && d.ch.every(t => !/Kari|\{N\}/.test(t)), "og bare vanlige utfordringer");
  await b.close(); console.log(bad ? `${bad} feil` : "alt ok"); process.exit(bad ? 1 : 0);
})();
