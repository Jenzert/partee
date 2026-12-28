// Premieutdelingen med stor tekst på en liten iPhone (320×568): ingenting går ut til siden, lange lagnavn brytes, polaroid-teksten viser hele navnet og «Vinner» står inne i stempelet.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const photo = "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="#c84"/></svg>').toString("base64");
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 3]].map(([name, par]) => ({ name, drink: "Pils", par }));
  const T = { t1: ["Parkeringsplassbrigaden", "🐸", [2, 2, 2]], t2: ["Skumtoppene", "🦊", [3, 2, 3]], t3: ["Hole in Wine", "🐝", [3, 3, 2]], t4: ["Siste stikk", "🦉", [5, 3, 4]] };
  const teams = {}, players = {};
  for (const [tid, [name, emoji, sc]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 3, done: true, ...(tid === "t4" ? { photo } : {}) }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { ...sc }, joinedAt: 1 }; }
  await put("games/premstor", { meta: { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, current: 2, host: "hostdev1", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "t2" }, { title: "Beste lagbilde", bonus: 2, winner: "t4" }] }, teams, players });
  const b = await chromium.launch(), errs = [];
  for (const z of [100, 150, 200]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(z => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.premstor", '"t1"'); document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${z}%!important}`; document.head.appendChild(s); }); }, z);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("http://localhost:8080/#g-premstor");
    let last = "", awards = null, winner = null;
    for (let k = 0; k < 45 && !winner; k++) { await wait(400); const t = await p.evaluate(() => document.querySelector(".ceremony")?.innerText.replace(/\s+/g, " ").slice(0, 30) ?? null); if (t === null) break; if (t === last) continue; last = t; await wait(900);
      const r = await p.evaluate(() => { const c = document.querySelector(".ceremony"), W = innerWidth;
        const out = [...c.querySelectorAll("*")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > W + 1); }).map(e => e.tagName + "." + (e.className.baseVal ?? e.className)).slice(0, 3);
        const fc = c.querySelector(".awpol figcaption"), st = c.querySelector(".awstamp");
        let stampOk = true; if (st) { const sb = st.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(st.firstChild); const tb = rg.getBoundingClientRect(); stampOk = tb.left >= sb.left + 4 && tb.right <= sb.right - 4; }
        return { out, fcCut: fc ? fc.scrollWidth > fc.clientWidth + 1 : null, stampOk, pic: !!fc, win: /\bvinner\b|julemester/i.test(c.innerText) }; });
      if (r.pic) awards = r; if (r.win) winner = r; }
    check(awards && !awards.out.length, `${z} %: kåringene går ikke ut til siden ${awards?.out.join(" ")}`);
    check(awards && awards.fcCut === false, `${z} %: polaroiden viser hele lagnavnet`);
    check(awards && awards.stampOk, `${z} %: «Vinner» står inne i stempelet`);
    check(winner && !winner.out.length, `${z} %: vinnerbildet med «Parkeringsplassbrigaden» går ikke ut til siden ${winner?.out.join(" ")}`);
    await ctx.close();
  }
  check(!errs.length, "ingen feil " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
