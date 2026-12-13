// Kveldens album på tavla: mens kvelden pågår og laget deres mangler bilde fra baren dere er på, starter albumet med et tomt bilde som tar bildet ved trykk. Når bildene er fra flere hull, markerer en liten rygg hvor hvert hull begynner. Tilskuere ser den gamle teksten. Rolig uten animasjon med redusert bevegelse.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const J = ["team1.jpg", "team2.jpg"].map(f => "data:image/jpeg;base64," + require("fs").readFileSync(__dirname + "/" + f).toString("base64"));
  const holes = ["Tilt", "Boca", "Kniven", "Lorry"].map(name => ({ name, drink: "Pils", par: 3 }));
  const seed = (gid, ph) => { const teams = {}, players = {}, photos = {};
    [["Bogeybanden", "🐸"], ["Skumtoppene", "🦊"], ["Hole in Wine", "🐝"]].forEach(([name, emoji], k) => { teams["t" + (k + 1)] = { name, emoji, joinedAt: k, ready: true, hole: 2 }; players["p" + k] = { name: "P" + k, tid: "t" + (k + 1), team: name, scores: { 0: 3, 1: 4 }, joinedAt: 1 }; });
    ph.forEach(([t, h], k) => photos[t + "~" + h] = { img: J[k % 2], at: Date.now() - 3600e3 + k * 60e3, tid: t, hole: h });
    return put("games/" + gid, { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" }, teams, players, photos }); };
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, team = "t1", W = 375) => { const ctx = await b.newContext({ viewport: { width: W, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(([g, t]) => { localStorage.setItem("pubgolf.tip", "true"); if (t) localStorage.setItem("pubgolf.team." + g, JSON.stringify(t)); }, [gid, team]);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400); await p.click('[data-tab="board"]'); await wait(900);
    await p.evaluate(() => document.querySelector(".album")?.scrollIntoView({ block: "center" })); await wait(200); return [ctx, p]; };
  const st = p => p.evaluate(() => { const al = document.querySelector(".album"); if (!al) return null; const s = al.querySelector("#albadd");
    return { first: al.firstElementChild?.id, slot: s && { aria: s.getAttribute("aria-label"), tag: s.tagName, text: s.textContent.replace(/\s+/g, " ").trim(), anim: getComputedStyle(s.querySelector(".ph i")).animationName, flash: getComputedStyle(s.querySelector(".ph"), "::after").animationName },
      spines: [...al.querySelectorAll(".albhole")].map(h => h.textContent + ":" + h.getAttribute("aria-hidden")), pics: al.querySelectorAll(".polaroid[data-pic]").length, empty: !!al.querySelector("div.polaroid.empty"),
      order: [...al.children].map(c => c.classList.contains("albhole") ? "|" : c.id === "albadd" ? "+" : "p").join("") }; });
  for (const rm of ["no-preference", "reduce"]) {
    const tg = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("alpl", [["t2", 0], ["t1", 0], ["t3", 1], ["t1", 1]]);
    const [ctx, p] = await open("alpl", rm); let r = await st(p);
    check(r && r.slot && r.first === "albadd", `${tg}: albumet starter med et tomt bilde for laget deres (${r && r.order})`);
    if (!r?.slot) { await ctx.close(); continue; }
    check(r.slot.tag === "BUTTON" && r.slot.aria === "Ta bilde fra Kniven til albumet", `${tg}: knappen sier hvilken bar (${r.slot.aria})`);
    check(/Deres bilde fra Kniven\?/.test(r.slot.text) && /Trykk for å ta det/.test(r.slot.text), `${tg}: teksten veileder (${r.slot.text})`);
    check(rm === "reduce" ? r.slot.anim === "none" && r.slot.flash === "none" : r.slot.anim !== "none" && r.slot.flash !== "none", `${tg}: kameraet ${rm === "reduce" ? "står stille" : "blinker"} (${r.slot.anim}/${r.slot.flash})`);
    check(r.spines.join(" ") === "Hull1:true Hull2:true", `${tg}: en rygg per hull, skjult for skjermleser (${r.spines})`);
    check(r.order === "+|pp|pp", `${tg}: ryggen står foran hvert hulls bilder (${r.order})`);
    if (rm === "no-preference") {
      // A tap opens the camera and the picture lands in the album for hole 3.
      const [fc] = await Promise.all([p.waitForEvent("filechooser", { timeout: 4000 }).catch(() => null), p.click("#albadd")]);
      check(!!fc, "trykk åpner kameraet");
      if (fc) { await fc.setFiles(__dirname + "/team1.jpg"); await wait(2200);
        const ph = await get("games/alpl/photos/t1~2"); check(ph && ph.hole === 2 && ph.tid === "t1", "bildet lagres på hull 3 for laget deres");
        r = await st(p); check(r && !r.slot && r.pics === 5 && r.spines.length === 3, `etterpå er det tomme bildet borte og hull 3 har fått rygg (${r && r.order})`); }
    }
    await ctx.close();
  }
  // Already a picture from this bar: no slot, one hole only: no spine.
  await seed("alpl2", [["t1", 2], ["t2", 2]]); { const [ctx, p] = await open("alpl2", "reduce"); const r = await st(p); check(r && !r.slot && !r.spines.length && r.pics === 2, `bilde fra denne baren finnes: ingen tom plass og ingen rygg (${r && r.order})`); await ctx.close(); }
  // Empty album: with a team the slot replaces the old text; a spectator still sees the text.
  await seed("alpl3", []); { const [ctx, p] = await open("alpl3", "reduce"); const r = await st(p); check(r && r.slot && !r.empty, "tomt album med lag: det tomme bildet tar bildet"); await ctx.close(); }
  { const [ctx, p] = await open("alpl3", "reduce", null); const r = await st(p); check(r && !r.slot && r.empty, "tilskuer uten lag: den gamle teksten står"); await ctx.close(); }
  // 320 px: nothing spills sideways.
  await seed("alpl", [["t2", 0], ["t1", 0], ["t3", 1], ["t1", 1]]); { const [ctx, p] = await open("alpl", "reduce", "t1", 320); const sw = await p.evaluate(() => document.documentElement.scrollWidth); check(sw <= 320, "320 px: ingen sidelengs rulling"); await ctx.close(); }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
