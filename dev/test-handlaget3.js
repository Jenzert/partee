// v615: håndlaget, runde 3. In the lobby the team-photo camera, the «what you play for» card and the empty lobby
// are line drawings instead of emoji.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const EMO = /\p{Extended_Pictographic}/u, mask = e => getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage;
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Pils 0,5", par: 3, challenge: { type: "bar", text: "Skål med bartenderen" } }));
  await put("games/hand3", { meta: { name: "Lørdagsgolf", host: "me", mode: "teams", status: "lobby", createdAt: Date.now(), holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Skumtoppene", emoji: "🦊", joinedAt: 1, ready: true }, t2: { name: "Gløgg", emoji: "🐸", joinedAt: 2 } }, players: { p1: { name: "Jens", tid: "t1", joinedAt: 1 }, p3: { name: "Ola", tid: "t2", joinedAt: 3 } } });
  await put("games/hand4", { meta: { name: "Tom lobby", host: "me", mode: "teams", status: "lobby", createdAt: Date.now(), holes } });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team.hand3", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto(SITE + "#g-hand3"); await p.reload(); await wait(2200);
  const r = await p.evaluate(m => { const f = new Function("e", "return (" + m + ")(e)"); const c = document.querySelector("#teamphoto .pcam");
    return { cam: c && c.textContent, camMask: c && f(c), ske: [...document.querySelectorAll(".stakes .ske.ic-ch, .stakes .ske.ic-duel")].map(e => ({ t: e.textContent, m: f(e) })), photo: document.querySelector("#teamphoto")?.textContent };
  }, mask.toString());
  check(r.cam === "" && /url\(/.test(r.camMask || ""), "kameraet på «Ta lagbilde» er en strektegning");
  check(!EMO.test(r.photo || "x") && /Ta lagbilde/.test(r.photo || ""), "knappen sier «Ta lagbilde» uten emoji: " + r.photo);
  check(r.ske.length === 2 && r.ske.every(s => s.t === "" && /url\(/.test(s.m || "")), "utfordringen og duellen har strekikoner: " + r.ske.length);
  await p.goto(SITE + "#g-hand4"); await p.reload(); await wait(2000);
  const e = await p.evaluate(m => { const f = new Function("e", "return (" + m + ")(e)"); const s = document.querySelector(".emptycard.waiting .big"); return s ? { t: s.textContent, m: f(s), h: s.getBoundingClientRect().height } : null; }, mask.toString());
  check(e && e.t === "" && /url\(/.test(e.m || "") && e.h > 20, "den tomme lobbyen har et tegnet flagg i stedet for 👀: " + JSON.stringify(e && { t: e.t, h: e.h }));
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(ow <= 0, "ingenting stikker ut: " + ow);
  await b.close(); process.exit(fails ? 1 : 0);
})();
