// v618: theme packs. On the website they are only shown; in the iPhone app (here a fake StoreKit plugin) they are bought once and picked in step 3.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const check = (c, m) => console.log(c ? "✓" : "✗", m);
(async () => {
  const b = await chromium.launch(), errs = [];
  const mk = async native => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(native => {
      localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true");
      if (!native) return;
      const owned = new Set(JSON.parse(localStorage.getItem("__owned") || "[]")), keep = () => localStorage.setItem("__owned", JSON.stringify([...owned])); window.__buys = []; // the fake App Store remembers purchases across reloads
      window.Capacitor = { isNativePlatform: () => true, Plugins: { ParteeStore: {
        products: async ({ ids }) => ({ products: ids.map(id => ({ id, price: id.endsWith("utdrikning") ? "kr 79,00" : "kr 59,00" })) }),
        owned: async () => ({ ids: [...owned] }),
        buy: async ({ id }) => { window.__buys.push(id); owned.add(id); keep(); return { ok: true }; },
        restore: async () => ({ ids: [...owned] }),
      } } };
    }, native);
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message)); return p;
  };
  const toStep3 = async p => { await p.goto("http://localhost:8080/"); await wait(1200); await p.click("#new"); await wait(600); await p.click("#manual"); await wait(400);
    for (const n of ["Bar A", "Bar B", "Bar C", "Bar D", "Bar E", "Bar F"]) { await p.fill("#in-newhole", n); await p.press("#in-newhole", "Enter"); await wait(150); }
    await p.click("#tonext"); await wait(700); };
  const st = p => p.evaluate(() => ({ cards: [...document.querySelectorAll("[data-pack]")].map(c => ({ k: c.dataset.pack, on: c.getAttribute("aria-pressed"), txt: c.textContent.replace(/\s+/g, " ").trim(), over: c.scrollWidth > c.clientWidth + 1 })),
    pack: draft?.pack || null, ch: draft?.holes.map(h => h.challenge.text), who: !!document.getElementById("in-who"), restore: !!document.getElementById("restore"),
    aw: [...document.querySelectorAll(".awp")].map(a => a.textContent.replace(/\s+/g, " ").trim()), toast: document.getElementById("toast").textContent }));

  // the website
  let p = await mk(false); await toStep3(p);
  let s = await st(p);
  check(s.cards.length === 4 && s.cards.every(c => c.on === "false" && !c.over) && /79 kr/.test(s.cards[0].txt) && !s.restore, `nettsiden viser fire pakker med pris (${s.cards.map(c => c.k).join(", ")}), uten «Gjenopprett»`);
  await p.click('[data-pack="utdrikning"]'); await wait(400); s = await st(p);
  check(!s.pack && /iPhone/.test(s.toast), `trykk på nettsiden velger ikke pakken, men sier hvor den kjøpes («${s.toast}»)`);
  await p.close();

  // the app
  p = await mk(true); await toStep3(p); await wait(300);
  s = await st(p);
  check(/kr 79,00/.test(s.cards[0].txt) && s.restore, `appen viser prisen fra App Store (${s.cards[0].txt.match(/kr [\d,]+/)?.[0]}) og «Gjenopprett kjøp»`);
  await p.click('[data-pack="utdrikning"]'); await wait(500); s = await st(p);
  const buys = await p.evaluate(() => window.__buys);
  check(s.pack === "utdrikning" && buys.length === 1 && s.who && !/kr 79/.test(s.cards[0].txt), "kjøpet går gjennom, pakken velges, prisen forsvinner og navnefeltet kommer");
  check(s.ch.every(t => !t.includes("{N}")), "uten navn trekkes ingen utfordringer med {N}");
  await p.fill("#in-who", "Kari"); await p.press("#in-who", "Enter"); await p.locator("#in-who").blur(); await wait(500); s = await st(p);
  const kari = s.ch.filter(t => /Kari/.test(t)).length;
  check(kari >= 2 && s.ch.every(t => !t.includes("{N}")), `med navnet får ${kari} av ${s.ch.length} hull en utfordring om Kari`);
  check(s.aw.some(a => /Beste tale til Kari/.test(a)) && !s.aw.some(a => /skål/i.test(a)), `kåringene får «Beste tale til Kari» (${s.aw.join(" | ")})`);
  const ph = await p.evaluate(() => document.getElementById("in-name").placeholder);
  check(ph === "Utdrikningslaget til Kari", `kvelden heter «${ph}» hvis navnet står tomt`);
  await p.screenshot({ path: "/tmp/pakker-valgt.png", fullPage: false });
  // julemodus and a pack exclude each other
  await p.click("#jul"); await wait(400); s = await st(p);
  check(!s.pack && (await p.evaluate(() => draft.jul)), "julemodus slår av pakken");
  // No Shame: every challenge from the pack
  await p.click('[data-pack="noshame"]'); await wait(500); s = await st(p);
  const ns = await p.evaluate(() => [...PACKS.noshame.ch.bar, ...PACKS.noshame.ch.vei]);
  check(s.pack === "noshame" && !(await p.evaluate(() => draft.jul)) && s.ch.every(t => ns.includes(t)), "No Shame slår av julemodus, og alle seks utfordringene kommer fra pakken");
  // back to the stag night and start
  await p.click('[data-pack="utdrikning"]'); await wait(500);
  check((await p.evaluate(() => window.__buys.length)) === 2, "en kjøpt pakke kjøpes ikke på nytt");
  await p.click("#start"); await wait(1500);
  const gid = await p.evaluate(() => view.gid);
  const meta = await (await fetch(`${DB}/games/${gid}/meta.json`)).json();
  check(meta?.pack === "utdrikning" && meta.packWho === "Kari" && meta.name === "Utdrikningslaget til Kari" && meta.awards.some(a => a.title === "Beste tale til Kari"), `runden lagres med pakken (${meta?.name}, ${meta?.awards.map(a => a.title).join(", ")})`);
  // restore on a fresh phone
  await p.evaluate(() => localStorage.removeItem("pubgolf.packs"));
  await p.goto("http://localhost:8080/"); await wait(1000); await p.click("#new"); await wait(500); await p.click("#manual"); await wait(300);
  await p.fill("#in-newhole", "Bar A"); await p.press("#in-newhole", "Enter"); await wait(200); await p.click("#tonext"); await wait(600);
  await p.click("#restore"); await wait(500); s = await st(p);
  check(!/kr 79/.test(s.cards[0].txt) && /Kjøpene/.test(s.toast), `«Gjenopprett kjøp» henter pakkene igjen («${s.toast}»)`);
  check(errs.length === 0, "ingen feil i konsollen " + errs.join(" | "));
  await b.close();
})();
