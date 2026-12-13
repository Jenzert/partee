// «Rop til de andre»: siste rop fra de siste ti minuttene står som en snakkeboble over knappene. Den som roper ser ordene som gikk ut («Dere ropte»), de andre ser hvem som ropte og får hint om å svare. Et nytt rop spretter inn én gang, men står stille med redusert bevegelse. Eldre rop og vanlige nyheter gir ingen boble.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, feed = {}) => { const teams = {}, players = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 1 }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3, 1: 3 }, joinedAt: 1 }; });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players, feed }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, t, rm, W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); localStorage.setItem("pubgolf.cer." + g, "1"); }, [gid, t]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); return [ctx, p]; };
  const st = p => p.evaluate(() => { const l = document.querySelector(".lastrop"); if (!l) return null;
    return { who: l.querySelector("small").textContent, q: l.querySelector("q").textContent, hint: l.querySelector(".lrhint")?.textContent || "", ours: l.classList.contains("ours"), inn: l.classList.contains("in"), anim: getComputedStyle(l.querySelector("p")).animationName, emo: l.querySelector(".lremo").textContent, before: l.nextElementSibling?.classList.contains("cheers"), sw: document.documentElement.scrollWidth }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("srop");
    const [ca, a] = await open("srop", "t1", rm), [cb, c] = await open("srop", "t2", rm);
    check(!(await st(a)) && !(await st(c)), `${tg}: ingen rop ennå: ingen boble`);
    await a.click("[data-cheer='0']"); await wait(120);
    let r = await st(a);
    check(r && r.ours && /^Dere ropte · nå$/i.test(r.who) && r.q.length > 3 && !r.hint && r.before, `${tg}: den som roper ser ordene som gikk ut, rett over knappene (${r && r.who} «${r && r.q}»)`);
    check(r && r.emo === "🍻" || r && r.emo.length > 0, `${tg}: boblen har ropets emoji (${r && r.emo})`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.inn && r.anim === "lrpop"), `${tg}: boblen ${rm === "reduce" ? "står stille" : "spretter inn"} (${r && r.anim})`);
    const sent = r && r.q;
    await wait(2600); r = await st(a);
    check(r && r.q === sent && r.ours, `${tg}: etter synk står samme rop der, bare én boble (${r && r.q})`);
    r = await st(c);
    check(r && !r.ours && /^Bogeybanden ropte · nå$/i.test(r.who) && r.q === sent && r.hint === "Svar med et rop under", `${tg}: de andre ser hvem som ropte og får hint om å svare (${r && r.who} / ${r && r.hint})`);
    check(r && (rm === "reduce" ? r.anim === "none" : r.inn), `${tg}: hos de andre ${rm === "reduce" ? "står den stille" : "spretter den inn"} (${r && r.anim})`);
    // Their answer replaces it on both phones.
    await wait(1600); await c.click("[data-cheer='4']"); await wait(2600);
    r = await st(a); check(r && !r.ours && /^Skumtoppene ropte/.test(r.who), `${tg}: svaret tar over boblen (${r && r.who})`);
    await ca.close(); await cb.close();
  }
  // On load an existing shout shows without popping; one older than ten minutes or plain news shows nothing.
  await seed("srop2", { a1: { at: Date.now() - 120e3, text: "Skumtoppene: Vi tar dere!", emo: "😈", kind: "cheer", team: "t2" } });
  { const [ctx, p] = await open("srop2", "t1", "no-preference"); const r = await st(p); check(r && !r.inn && /2 min/.test(r.who) && r.q === "Vi tar dere!", `lastet side: rop fra 2 min siden står uten å sprette (${r && r.who})`); await ctx.close(); }
  await seed("srop3", { a1: { at: Date.now() - 900e3, text: "Skumtoppene: Vi tar dere!", emo: "😈", kind: "cheer", team: "t2" }, a2: { at: Date.now() - 60e3, text: "Skumtoppene tok birdie på Tilt", emo: "🐦", team: "t2" } });
  { const [ctx, p] = await open("srop3", "t1", "reduce"); const r = await st(p); check(!r, "rop eldre enn ti minutter og vanlige nyheter: ingen boble"); await ctx.close(); }
  // The host's call has no team to answer.
  await seed("srop4", { a1: { at: Date.now() - 30e3, text: "Verten: 10 minutter til neste bar!", emo: "⏰", kind: "cheer", team: "t2" } });
  { const [ctx, p] = await open("srop4", "t1", "reduce", 320); const r = await st(p); check(r && r.sw <= 320 && !r.hint && /^Verten ropte/.test(r.who), `320 px: vertens rop får plass, uten svarhint (${r && r.who} / ${r && r.sw})`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
