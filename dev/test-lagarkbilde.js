// v581: the team sheet (tap a team on Lagene) shows the team photo as a print that develops in; a team without one says so plainly.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const now = Date.now(), J = "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/team1.jpg").toString("base64");
  const holes = ["Tilt", "Kulturhuset", "Bar Boca", "Lorry"].map(n => ({ name: n, drink: "Pils", par: 3 }));
  await fetch(`${DB}/games/lgab.json`, { method: "PUT", body: JSON.stringify({ meta: { name: "Arkkveld", createdAt: now - 3600e3, startedAt: now - 3000e3, holes, mode: "teams", status: "live", current: 1, host: "x", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, hole: 1, ready: true }, t2: { name: "Slurkene", emoji: "🦊", joinedAt: 2, hole: 2, ready: true, photo: J }, t3: { name: "Humlene", emoji: "🐝", joinedAt: 3, hole: 1, ready: true } },
    players: { a: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: { 0: 3 }, joinedAt: 1 }, c: { name: "Ola", tid: "t2", team: "Slurkene", scores: { 0: 4, 1: 3 }, joinedAt: 3 }, d: { name: "Siri", tid: "t3", team: "Humlene", scores: { 0: 3 }, joinedAt: 4 } } }) });
  const b = await chromium.launch(), errs = [];
  for (const rm of ["no-preference", "reduce"]) {
    const t = rm === "reduce" ? "rolig" : "bevegelse";
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team.lgab", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-lgab"); await wait(1400);
    await p.locator("nav.tabs button", { hasText: "Lagene" }).click(); await wait(900);
    const sheet = () => p.evaluate(() => { const s = document.querySelector(".bsheet"), f = s?.querySelector(".tsphoto"), img = f?.querySelector("img"), r = f?.getBoundingClientRect();
      return s && { photo: !!img, src: img?.src.slice(0, 22) || "", alt: img?.alt || "", cap: f?.querySelector("figcaption")?.textContent || "", anim: f ? getComputedStyle(f).animationName : "", ianim: img ? getComputedStyle(img).animationName : "", nopic: s.querySelector(".tsnopic")?.textContent.trim() || "", inside: r ? r.left >= 0 && r.right <= 375 : true, w: r?.width || 0, order: f ? !!(f.compareDocumentPosition(s.querySelector(".tsplayers")) & 4) : true }; });
    const open = async name => { await p.locator("[data-tsheet]", { hasText: name }).click(); await wait(1100); };
    const close = async () => { await p.keyboard.press("Escape"); await wait(600); if (await p.locator("#sheetbg").count()) { await p.locator("#sheetclose").click(); await wait(600); } };
    await open("Slurkene"); let s = await sheet();
    check(s && s.photo && /^data:image\/jpeg/.test(s.src) && s.alt === "Lagbildet til Slurkene", `${t}: arket til Slurkene viser lagbildet deres (${s?.alt})`);
    check(s && /Lagbildet/.test(s.cap) && /🦊/.test(s.cap) && s.inside && s.w > 150 && s.order, `${t}: bildet har bildetekst, står inne på skjermen og kommer før spillerne`);
    check(rm === "reduce" ? s.anim === "none" && s.ianim === "none" : s.anim === "tsdev" && s.ianim === "tsdevimg", `${t}: bildet ${rm === "reduce" ? "står rett der" : "fremkalles inn"}`);
    await close();
    await open("Humlene"); s = await sheet();
    check(s && !s.photo && s.nopic === "📷 Laget har ikke tatt lagbilde ennå.", `${t}: lag uten bilde får en rolig linje («${s?.nopic}»)`);
    await close();
    await open("Bogeybanden"); s = await sheet();
    check(s && !s.photo && /Dere har ikke tatt lagbilde ennå/.test(s.nopic), `${t}: eget lag uten bilde: «Dere har ikke tatt lagbilde ennå.»`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
