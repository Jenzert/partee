// «Fant ikke runden»: koden vises som brikker, og tegn som aldri finnes i en kode (tall, I, L, O, Q) blir røde og vrir seg. Teksten sier hva som ser feil ut: ulovlige tegn, feil lengde, eller at koden ser riktig ut og runden kanskje er slettet. Runder denne mobilen kjenner står som knapper. Med redusert bevegelse står alt stille.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  await put("games/fkabc", { meta: { name: "Julebordgolf", createdAt: Date.now(), holes: [{ name: "Tilt", drink: "Pils", par: 3 }], mode: "teams", status: "lobby", host: "x" } });
  const b = await chromium.launch(), errs = [];
  const open = async (code, rm, mine = [], W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(m => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.mine", JSON.stringify(m)); }, mine);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/"); await wait(1200);
    await p.fill("#in-code", code); await p.press("#in-code", "Enter"); await wait(1600); return [ctx, p]; };
  const st = p => p.evaluate(() => { const t = document.querySelector(".misstiles");
    return { hint: document.querySelector(".emptycard p.small")?.textContent.trim(), tiles: t ? [...t.children].map(s => (s.classList.contains("bad") ? "!" : s.classList.contains("gap") ? "_" : "") + s.textContent).join(" ") : null, aria: t?.getAttribute("aria-hidden"),
      anim: t?.querySelector(".bad") ? getComputedStyle(t.querySelector(".bad")).animationName : "", mine: [...document.querySelectorAll("[data-mine]")].map(b => b.dataset.mine), sw: document.documentElement.scrollWidth }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    let [ctx, p] = await open("zzqqx", rm); let r = await st(p);
    check(r.tiles === "Z Z !Q !Q X" && r.aria === "true", `${tg}: brikkene viser koden, Q er rød (${r.tiles})`);
    check(r.hint === "Q kan ikke være riktig. Kodene har aldri I, L, O, Q eller tall.", `${tg}: teksten peker på Q (${r.hint})`);
    check(rm === "reduce" ? r.anim === "none" : /missbad/.test(r.anim), `${tg}: den røde brikken ${rm === "reduce" ? "står stille" : "vrir seg"} (${r.anim})`);
    await ctx.close();
  }
  { const [ctx, p] = await open("ab1o5", "reduce"); const r = await st(p); check(r.hint === "1, O og 5 kan ikke være riktig. Kodene har aldri I, L, O, Q eller tall." && r.tiles === "A B !1 !O !5", `flere feil tegn (${r.hint})`); await ctx.close(); }
  { const [ctx, p] = await open("abcdef", "reduce"); const r = await st(p); check(r.hint === "Du skrev 6 tegn, men koden har fem bokstaver." && r.tiles === "A B C D E F", `for lang kode (${r.hint})`); await ctx.close(); }
  { const [ctx, p] = await open("abcd", "reduce"); const r = await st(p); check(r.hint === "Du skrev 4 tegn, men koden har fem bokstaver." && r.tiles === "A B C D _", `for kort kode får en tom brikke (${r.tiles})`); await ctx.close(); }
  { const [ctx, p] = await open("abcde", "reduce"); const r = await st(p); check(/^Koden ser riktig ut, men runden finnes ikke/.test(r.hint) && !/!/.test(r.tiles), `gyldig kode uten runde (${r.hint})`); await ctx.close(); }
  // Rounds on this phone are a tap away, and the tap opens the round.
  { const [ctx, p] = await open("zzqqx", "reduce", [{ id: "fkabc", name: "Julebordgolf", n: 1, mode: "teams" }, { id: "zzqqx", name: "Samme" }]);
    let r = await st(p); check(r.mine.join() === "fkabc", `rundene på mobilen står som knapper, ikke den samme koden (${r.mine})`);
    const txt = await p.locator("[data-mine]").first().textContent(); check(/Julebordgolf/.test(txt) && /Kode FKABC/.test(txt), `knappen har navn og kode (${txt.trim()})`);
    await p.click("[data-mine]"); await wait(1500); const h = await p.evaluate(() => location.hash); check(/fkabc/.test(h), `trykk åpner runden (${h})`); await ctx.close(); }
  { const [ctx, p] = await open("zzqqx", "reduce", []); const r = await st(p); check(!r.mine.length, "ingen kjente runder: ingen liste"); await ctx.close(); }
  { const [ctx, p] = await open("zzqqxzzq", "reduce", [], 320); const r = await st(p); check(r.sw <= 320, `320 px: åtte brikker får plass (${r.sw})`); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
