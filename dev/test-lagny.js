// Et lag som nettopp er med og står på hull 1 for første gang: «Slik fører dere» forklarer +, ★ og ⚑ (som dommerlinja),
// lagbildet er ett trykk unna, og knappen sier hva den gjør. «Skjønner!» fjerner kortet for godt.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Kniven", 3]].map(([name, par]) => ({ name, par, drink: "Pils" }));
  await fetch(DB + "/games/lagny.json", { method: "PUT", body: JSON.stringify({ meta: { name: "Runden", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now(), host: "hostdev", awards: [{ title: "Beste lagbilde", bonus: 2, winner: "" }] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 0 }, t2: { name: "Skum", emoji: "🦊", joinedAt: 2, ready: true, hole: 0 } }, players: { p0: { name: "Jens", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 0 }, p1: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", team: "Skum", scores: {}, joinedAt: 1 } } }) });
  const b = await chromium.launch(), W = +(process.env.VW || 375);
  const ctx = await b.newContext({ viewport: { width: W, height: 667 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.team.lagny", '"t1"'); localStorage.setItem("pubgolf.age18", "true"); });
  const p = await ctx.newPage(); await p.goto("http://localhost:8080/#g-lagny"); await wait(2200);
  const r = await p.evaluate(() => { const m = document.querySelector("main").innerText.replace(/\s+/g, " "), top = el => el && el.getBoundingClientRect().top; return { m, tipTop: top([...document.querySelectorAll("main section, main div")].find(e => /^Slik fører dere/.test(e.innerText.trim()))), rowTop: top(document.querySelector("[data-tgrp] [data-rs]")), plusBot: (b => b && b.getBoundingClientRect().bottom)(document.querySelector("[data-tgrp] [data-rs][data-d=\"1\"]")), ctaTop: top(document.querySelector(".ctabar")), cta: document.querySelector(".ctabar")?.innerText.trim(), chip: !!document.querySelector("#lbchip") }; });
  ok(/Slik fører dere/.test(r.m) && /Første trykk gir par/.test(r.m) && /Klarte utfordringen/.test(r.m) && /Straff/.test(r.m), "«Slik fører dere» forklarer +, ★ og ⚑");
  ok(r.tipTop != null && r.rowTop != null && r.tipTop > r.rowTop, "v626: forklaringen står under slurkeknappene den forklarer");
  ok(r.plusBot != null && r.plusBot < r.ctaTop, "v626: + for første spiller synes uten å scrolle, over «Ferdig med hull»");
  const sc = await p.evaluate(() => { const c = document.querySelector(".hchips.wide"); if (!c) return null; const last = c.lastElementChild; c.scrollLeft = 1e4; const r = last.getBoundingClientRect(); return { scrolls: c.scrollWidth > c.clientWidth, inView: r.right <= innerWidth && r.left >= 0, x: getComputedStyle(c).overflowX }; });
  ok(sc && sc.x === "auto" && sc.inView, `v626: knappene på hullet ligger i én rad, og den siste kan dras fram (${JSON.stringify(sc)})`);
  ok(/Ferdig med hull 1/.test(r.cta), `knappen sier hva den gjør («${r.cta}»)`);
  ok(r.chip, "lagbildet er ett trykk unna (🏆 Lagbilde −2)");
  await p.click("text=Skjønner!"); await wait(600);
  ok(!/Slik fører dere/.test(await p.evaluate(() => document.querySelector("main").innerText)), "«Skjønner!» fjerner kortet");
  await p.reload(); await wait(1800);
  ok(!/Slik fører dere/.test(await p.evaluate(() => document.querySelector("main").innerText)), "og det kommer ikke tilbake");
  await b.close(); console.log(fails ? `${fails} feil` : "alt ok"); process.exit(fails ? 1 : 0);
})();
