// Odd team photos: a 4000×3000 phone photo, a panorama, a tall one, a HEIC the browser can't read, and a very heavy one.
// Each is shrunk before it is stored, fills the badge, and errors are said in plain words.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs"), os = require("os"), path = require("path");
const DB = "http://localhost:9000", SITE = "http://localhost:8080/", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "partee-bilder-"));
  // Make the test pictures in a blank page.
  const maker = await b.newPage();
  const make = async (name, w, h, kind, noise) => { const data = await maker.evaluate(async ([w, h, kind, noise]) => {
    const c = new OffscreenCanvas(w, h), x = c.getContext("2d"); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#c84"); g.addColorStop(1, "#48c"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#fff"; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 4, 0, 7); x.fill();
    if (noise) { const id = x.getImageData(0, 0, w, h); for (let i = 0; i < id.data.length; i += 4) { id.data[i] = Math.random() * 255; id.data[i + 1] = Math.random() * 255; id.data[i + 2] = Math.random() * 255; } x.putImageData(id, 0, 0); }
    const blob = await c.convertToBlob({ type: kind, quality: .95 }); const buf = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768)); return btoa(s); }, [w, h, kind, noise]);
    const f = path.join(dir, name); fs.writeFileSync(f, Buffer.from(data, "base64")); return f; };
  const files = { stor: await make("stor.jpg", 4000, 3000, "image/jpeg"), panorama: await make("panorama.jpg", 6000, 1000, "image/jpeg"), staaende: await make("staaende.jpg", 1000, 3000, "image/jpeg"), tung: await make("tung.png", 2400, 1800, "image/png", true) };
  files.heic = path.join(dir, "bilde.heic"); fs.writeFileSync(files.heic, Buffer.from("00000018667479706865696300000000", "hex"));
  console.log("   tung.png:", (fs.statSync(files.tung).size / 1e6).toFixed(1), "MB");
  await maker.close();
  const players = { p1: { name: "Jens", tid: "t1", scores: {}, joinedAt: 1 } };
  for (const [kind, f] of Object.entries(files)) {
    await put("games/bildxx", null);
    await put("games/bildxx", { meta: { name: "Bilder", createdAt: Date.now(), holes: [{ name: "Tilt", drink: "Pils", par: 3 }], mode: "teams", status: "lobby", host: "x", awards: [{ title: "Beste lagbilde", bonus: 2 }] }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 0, joinedAt: 1 } }, players });
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"bilddev"'); localStorage.setItem("pubgolf.team.bildxx", '"t1"'); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto(SITE + "#g-bildxx"); await wait(1400);
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#teamphoto")]); await fc.setFiles(f);
    await p.waitForSelector("#picuse", { timeout: 8000 }).catch(() => {}); await wait(500);
    if (kind === "heic") {
      const t = await p.textContent("#toast").catch(() => "");
      check(/HEIC/.test(t) && !(await p.$("#picuse")), `HEIC gir en forståelig melding (v466): «${(t || "").trim().slice(0, 80)}»`);
      await ctx.close(); continue;
    }
    if (!(await p.$("#picuse"))) { check(false, `${kind}: bildet kom fram til forhåndsvisningen (${(await p.textContent("#toast").catch(() => "")).trim()})`); await ctx.close(); continue; }
    await p.click("#picuse"); await wait(1200);
    const t = { photo: ((await (await fetch(`${DB}/games/bildxx/photos/t1.json`)).json()) || {}).img };
    const dims = await p.evaluate(src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([0, 0]); i.src = src; }), t.photo || "");
    const ratio = Math.max(...dims) / Math.max(1, Math.min(...dims));
    check(!!t.photo && t.photo.length <= 190000 && Math.max(...dims) <= 640 && ratio <= 2.01, `${kind}: lagret som ${dims.join("×")} (${Math.round((t.photo || "").length / 1000)} kB), høyst 640 px og høyst 2:1`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  await b.close(); process.exit(fails ? 1 : 0);
})();
