// v580: the route meter on Rute marks every bar: played ones gold, the one you head for (or stand at) pulses, the finish is dashed. Calm with reduced motion.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const seed = (gid, atBar) => put("games/" + gid, { meta: { name: "Fredag", createdAt: Date.now(), startedAt: Date.now() - 3600e3, status: "live", mode: "teams", current: 2, host: "x", holes: ["Tilt", "Boca", "Sara", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 })) },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 2, joinedAt: 1, ready: true }, t2: { name: "Skumtoppene", emoji: "🦊", hole: 1, joinedAt: 2, ready: true } },
    players: { p1: { name: "Ola", tid: "t1", scores: Object.assign({ 0: 3, 1: 2 }, atBar ? { 2: 2 } : {}), joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: { 0: 2 }, joinedAt: 2 } } });
  const b = await chromium.launch(), errs = [];
  const open = async (gid, rm, vw = 375) => {
    const ctx = await b.newContext({ viewport: { width: vw, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: rm });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); localStorage.setItem("pubgolf.team." + g, '"t1"'); }, gid);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-" + gid); await wait(1400);
    await p.locator("nav.tabs button", { hasText: "Rute" }).click(); await wait(900); return [ctx, p];
  };
  const st = p => p.evaluate(() => { const lb = document.querySelector(".leftbar"), m = lb.querySelector(".lbmeter"), mr = m.getBoundingClientRect(), L = lb.getBoundingClientRect(), f = m.querySelector("i").getBoundingClientRect();
    const ts = [...m.querySelectorAll(".lbtick")].map(t => { const r = t.getBoundingClientRect(); return { cls: t.className.replace("lbtick", "").trim(), cx: r.left + r.width / 2, cy: r.top + r.height / 2, l: r.left, r: r.right, anim: getComputedStyle(t).animationName }; });
    return { ts, mr: { l: mr.left, r: mr.right, cy: mr.top + mr.height / 2, w: mr.width }, fillEnd: f.right, inL: L.left, inR: L.right, label: lb.querySelector(".label").textContent, ov: getComputedStyle(m).overflow, aria: m.getAttribute("aria-valuenow") }; });
  for (const rm of ["no-preference", "reduce"]) {
    const t = rm === "reduce" ? "rolig" : "bevegelse";
    await seed("rpwalk", false); let [ctx, p] = await open("rpwalk", rm); let r = await st(p);
    check(r.ts.length === 4, `${t}: fire barer gir fire prikker på stripa (${r.ts.length})`);
    check(r.ts.map(x => x.cls.split(" ").filter(c => c && c !== "fin").join("")).join(",") === "done,done,next,", `${t}: på vei til hull 3 er to prikker gule og hull 3 er neste (${r.ts.map(x => x.cls).join("|")})`);
    check(r.ts.every((x, k) => Math.abs(x.cx - (r.mr.l + r.mr.w * (k + 1) / 4)) < 10 && Math.abs(x.cy - r.mr.cy) < 1.5), `${t}: prikkene står der barene hører hjemme på stripa`);
    check(Math.abs(r.ts[1].cx - r.fillEnd) < 6, `${t}: siste spilte bar står på enden av den gule stripa`);
    check(r.ts.every(x => x.l >= r.inL && x.r <= r.inR), `${t}: alle prikkene er inne i kortet`);
    check(/fin/.test(r.ts[3].cls), `${t}: siste prikk er målet`);
    check(rm === "reduce" ? r.ts[2].anim === "none" : r.ts[2].anim === "lbtpulse", `${t}: neste bar ${rm === "reduce" ? "står stille" : "pulserer"}`);
    await ctx.close();
    await seed("rpbar", true); [ctx, p] = await open("rpbar", rm); r = await st(p);
    check(r.ts.map(x => x.cls.split(" ").filter(c => c && c !== "fin").join("")).join(",") === "done,done,next," && /på hull 3/.test(r.label), `${t}: på baren er det baren dere står på som lyser (${r.label})`);
    await ctx.close();
  }
  const [ctx, p] = await open("rpwalk", "reduce", 320); const r = await st(p);
  check(r.ts.every(x => x.l >= r.inL && x.r <= r.inR) && r.ts[3].r <= 320, "320 px: prikkene holder seg inne");
  await ctx.close();
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
