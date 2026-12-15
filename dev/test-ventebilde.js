// v594: «Mens dere venter» for a team home without a photo offers «Ta lagbildet nå» (opens the camera) instead of «Stem på beste lagbilde» with nothing to vote on. With your photo and no others: a calm note. With photos to vote on: the vote button as before.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms)), SHOT = process.env.SHOT;
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const ph = c => "data:image/svg+xml;base64," + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="${c}"/></svg>`).toString("base64");
(async () => {
  await fetch(DB + "/__reset");
  const holes = ["Schouskjelleren", "Bar Boca", "Café Sara"].map(name => ({ name, drink: "Øl", par: 2 })), sc = a => Object.fromEntries(a.map((v, i) => [i, v]));
  const cases = { vbnone: [null, null], vbmine: [ph("#c33"), null], vbboth: [ph("#c33"), ph("#3a3")] };
  for (const [gid, [p1, p2]] of Object.entries(cases))
    await put("games/" + gid, { meta: { name: "Fredagsgolf", host: "x", mode: "teams", status: "live", startedAt: Date.now() - 3000e3, holes, awards: [{ title: "Beste lagbilde", bonus: 2 }] },
      teams: { t1: { name: "Skumtoppene", emoji: "🦊", hole: 2, done: true, joinedAt: 1, ...(p1 ? { photo: p1 } : {}) }, t2: { name: "Gløgg", emoji: "🐸", hole: 1, joinedAt: 2, ...(p2 ? { photo: p2 } : {}) } },
      players: { p1: { name: "Jens", tid: "t1", scores: sc([2, 3, 2]), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: sc([3]), joinedAt: 2 } } });
  const b = await chromium.launch();
  const look = async (gid, rm = "no-preference") => {
    const ctx = await b.newContext({ viewport: { width: +(process.env.VW || 375), height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.dev", '"me"'); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-" + gid); await wait(2000);
    await p.evaluate(() => document.querySelector(".waitlist")?.scrollIntoView({ block: "center" })); await wait(300);
    if (SHOT) await p.screenshot({ path: `${SHOT}/ventebilde-${gid}.png` });
    const r = await p.evaluate(() => { const w = document.querySelector(".waitlist"); const pic = w?.querySelector("#waitpic"); return { pic: pic?.textContent.replace(/\s+/g, " ").trim() || "", vote: !!w?.querySelector('[data-to="awardsec"]'), ok: w?.querySelector(".waitpicok")?.textContent || "", anim: pic ? getComputedStyle(pic.querySelector(".pcam")).animationName : "", inside: !pic || pic.getBoundingClientRect().right <= w.getBoundingClientRect().right }; });
    if (r.pic) { await p.evaluate(() => { window.__took = 0; takePhoto = () => { window.__took++; }; }); await p.click("#waitpic"); r.took = await p.evaluate(() => window.__took); }
    await ctx.close(); return r;
  };
  const n = await look("vbnone"), m = await look("vbmine"), bo = await look("vbboth"), rm = await look("vbnone", "reduce");
  check(/Ta lagbildet nå/.test(n.pic) && /−2 slag/.test(n.pic) && !n.vote, "uten lagbilde: «Ta lagbildet nå» med hva det kan gi, ingen avstemning: " + n.pic);
  check(n.took === 1, "knappen åpner kameraet");
  check(n.anim === "wpcam" && rm.anim === "none", "kameraet vipper litt, men står stille med redusert bevegelse");
  check(n.inside, "knappen holder seg inne i kortet");
  check(!m.pic && !m.vote && /Lagbildet deres er med/.test(m.ok), "med eget bilde og ingen andre: en rolig linje om at bildet er med");
  check(bo.vote && !bo.pic, "med bilder å stemme på: «Stem på beste lagbilde» som før");
  await b.close(); process.exit(fails ? 1 : 0);
})();
