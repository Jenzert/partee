// Album snapshots are kept small (about 110 kB), because everyone downloads all of them; a dark, grainy bar photo
// still goes through, sharp enough for the phone. The team photo, which is voted on, keeps its size.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs"), os = require("os"), path = require("path");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const get = p => fetch(`${DB}/${p}.json`).then(r => r.json());
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "albstr-"));
  // A 12-megapixel stand-in for a bar at night: dark gradients, lamps and heavy sensor grain (the worst case for JPEG).
  const mk = await b.newPage();
  for (const [f, grain] of [["grain.jpg", 127], ["calm.jpg", 8]]) {
    const u = await mk.evaluate(g => { const c = document.createElement("canvas"); c.width = 4032; c.height = 3024; const x = c.getContext("2d");
      const gr = x.createLinearGradient(0, 0, 4032, 3024); gr.addColorStop(0, "#2a1608"); gr.addColorStop(.5, "#6b3d14"); gr.addColorStop(1, "#120a05"); x.fillStyle = gr; x.fillRect(0, 0, 4032, 3024);
      for (let k = 0; k < 14; k++) { x.fillStyle = `hsl(${30 + k * 9},70%,${40 + (k % 4) * 10}%)`; x.beginPath(); x.arc(300 + k * 270, 600 + (k % 3) * 800, 140 + (k % 5) * 40, 0, 7); x.fill(); }
      // Grain and clutter at the scale that survives shrinking to the album size (busy walls, crowds, bottles).
      const m = document.createElement("canvas"); m.width = 1008; m.height = 756; const y = m.getContext("2d"), d = y.createImageData(1008, 756), a = d.data; let s = 7;
      for (let i = 0; i < a.length; i += 4) { for (let ch = 0; ch < 3; ch++) { s = (s * 1103515245 + 12345) & 0x7fffffff; a[i + ch] = 128 + (s % (2 * g + 1)) - g; } a[i + 3] = 255; }
      y.putImageData(d, 0, 0); x.globalAlpha = .55; x.imageSmoothingEnabled = false; x.drawImage(m, 0, 0, 4032, 3024); x.globalAlpha = 1;
      return c.toDataURL("image/jpeg", .92); }, grain);
    fs.writeFileSync(path.join(dir, f), Buffer.from(u.split(",")[1], "base64"));
  }
  await mk.close();
  const holes = ["Tilt", "Boca", "Kniven"].map(name => ({ name, drink: "Pils", par: 3 }));
  await put("games/albstr", { meta: { name: "Fredagsgolf", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now() - 3600e3, host: "hostdev" },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1, ready: true, hole: 0 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2, ready: true, hole: 1 } },
    players: { p1: { name: "Ola", tid: "t1", team: "Bogeybanden", scores: {}, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", team: "Skumtoppene", scores: { 0: 3 }, joinedAt: 2 } } });
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.albstr", '"t1"'); });
  const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
  await p.goto("http://localhost:8080/#g-albstr"); await wait(1400);
  const dims = u => p.evaluate(async u => { const im = new Image(); im.src = u; await im.decode(); return Math.max(im.width, im.height); }, u);
  for (const [f, hole, what] of [["grain.jpg", 0, "kornete bilde fra mørk bar"], ["calm.jpg", 1, "rolig bilde"]]) {
    // Catch the hidden file field takePhoto opens, the same path as the album's camera button, and hand it the file.
    await p.evaluate(h => { window.__inp = null; const c = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === "file") { window.__inp = this; document.body.appendChild(this); this.hidden = true; } else c.call(this); }; takePhoto(data.G, data.G.byId.t1, h); HTMLInputElement.prototype.click = c; }, hole);
    const ch = await p.evaluateHandle(() => window.__inp);
    if (!(await p.evaluate(() => !!window.__inp))) { check(false, what + ": kameraet åpnet seg"); continue; }
    await ch.asElement().setInputFiles(path.join(dir, f)); await wait(3500);
    const ph = await get(`games/albstr/photos/t1~${hole}`);
    const n = ph?.img?.length || 0, side = n ? await dims(ph.img) : 0;
    check(n > 0 && n <= 110000, `${what}: albumbildet er lite nok (${Math.round(n / 1000)} kB, før opptil 190)`);
    check(side >= 300, `${what}: og fortsatt stort nok for telefonen (${side} px på den lange siden)`);
    if (f === "calm.jpg") check(side === 560, `${what}: et rolig bilde beholder full størrelse (${side} px)`);
  }
  await b.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(fails ? fails + " feil" : "alt ok"); process.exit(fails ? 1 : 0);
})();
