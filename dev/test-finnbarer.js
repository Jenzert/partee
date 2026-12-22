// v623: «Finn ruta» never spins forever, and «Barer i nærheten» makes the route from where the phone is.
// A map server that hangs is given up after a few seconds and the next one is asked; a geocoder that fails has a stand-in;
// an unknown place and a dead network each end with words, not a spinner. The phone's position replaces the typed area.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const BARS = { elements: [
  { lat: 59.9201, lon: 10.7601, tags: { amenity: "pub", name: "Nærmest Pub" } },
  { lat: 59.9203, lon: 10.7603, tags: { amenity: "bar", name: "Kjelleren" } },
  { lat: 59.9205, lon: 10.7605, tags: { amenity: "pub", name: "Hjørnet" } },
  { lat: 59.9207, lon: 10.7607, tags: { amenity: "biergarten", name: "Ølhagen" } }] };
const json = (r, v) => r.fulfill({ contentType: "application/json", body: JSON.stringify(v) });
(async () => {
  const b = await chromium.launch();
  const run = async (label, routes, act, opts = {}) => {
    const { initScript, ...copts } = opts;
    const ctx = await b.newContext({ viewport: { width: +process.env.VW || 375, height: 812 }, isMobile: true, hasTouch: true, ...copts });
    if (initScript) await ctx.addInitScript(initScript);
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    const log = [];
    await ctx.route(/nominatim|overpass|photon|mail\.ru/, async r => { const u = r.request().url(); log.push(u.replace(/\?.*/, "") + " " + (r.request().postData() || "")); const h = routes.find(([re]) => re.test(u)); if (!h) return r.abort(); return h[1](r); });
    await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
    const p = await ctx.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); fails++; });
    await p.goto("http://localhost:8080/"); await wait(1000); await p.click("#new"); await wait(700);
    await p.evaluate(() => { draft.count = 3; });
    const t0 = Date.now(); await act(p);
    // wait until the search ends, at most 60 s
    for (let k = 0; k < 120 && await p.evaluate(() => !!(draft?.busy || draft?.locating)); k++) await wait(500);
    const s = await p.evaluate(() => ({ step: draft?.step, busy: !!draft?.busy, area: draft?.area, holes: (draft?.holes || []).map(h => h.name), note: draft?.note || "", hint: document.querySelector(".fieldhint")?.textContent || "", pressed: document.getElementById("nearme")?.getAttribute("aria-pressed"), native: window.__nativeAsked || 0, web: window.__webAsked || 0 }));
    s.secs = (Date.now() - t0) / 1000; s.log = log;
    await ctx.close(); return s;
  };
  const typed = async p => { await p.fill("#in-area", "Grünerløkka"); await p.click("#suggest"); };
  const hang = () => {}; // never answers

  // 1. the main map server hangs: the next server answers and the route comes in time
  let s = await run("hang", [[/nominatim.*search/, r => json(r, [{ lat: "59.92", lon: "10.76" }])], [/overpass-api\.de/, hang], [/private\.coffee/, r => json(r, BARS)]], typed);
  check(s.step === 2 && s.holes.length === 3 && s.secs < 8, `hovedserveren henger: neste server svarer, ruta kommer på ${s.secs.toFixed(1)} s (${s.holes.join(", ")})`);

  // 2. the main map server says it is busy (HTML 504): the next one is asked at once
  s = await run("504", [[/nominatim.*search/, r => json(r, [{ lat: "59.92", lon: "10.76" }])], [/overpass-api\.de/, r => r.fulfill({ status: 504, contentType: "text/html", body: "<html>Gateway Timeout</html>" })], [/kumi/, r => r.fulfill({ status: 429, body: "rate" })], [/private\.coffee/, r => json(r, BARS)]], typed);
  check(s.step === 2 && s.holes.length === 3 && s.secs < 8, `opptatt server (504, 429): tredje server svarer på ${s.secs.toFixed(1)} s`);

  // 2b. every Overpass server is down: Nominatim's own list of pubs and bars makes the route
  s = await run("nominatim", [[/nominatim.*amenity=pub/, r => json(r, [{ lat: "59.9201", lon: "10.7601", name: "Nærmest Pub", type: "pub", address: { road: "Thorvald Meyers gate", house_number: "1" } }, { lat: "59.9203", lon: "10.7603", name: "Terrassen", type: "pub", extratags: { outdoor_seating: "yes" } }])], [/nominatim.*amenity=bar/, r => json(r, [{ lat: "59.9205", lon: "10.7605", name: "Kjelleren", type: "bar" }])], [/nominatim.*amenity=biergarten/, r => json(r, [])], [/nominatim.*search/, r => json(r, [{ lat: "59.92", lon: "10.76" }])], [/overpass-api\.de/, r => r.fulfill({ status: 502, body: "at capacity" })], [/kumi|coffee/, r => r.fulfill({ status: 200, contentType: "text/html", body: "<html>error</html>" })]], typed);
  check(s.step === 2 && s.holes.length === 3 && s.holes.includes("Terrassen"), `alle Overpass-servere nede: barene hentes fra Nominatim i stedet (${s.holes.join(", ")}, ${s.secs.toFixed(1)} s)`);

  // 3. the place search is down: Photon finds the place instead
  s = await run("photon", [[/nominatim/, r => r.fulfill({ status: 503, body: "" })], [/photon/, r => json(r, { features: [{ geometry: { coordinates: [10.76, 59.92] } }] })], [/overpass-api\.de/, r => json(r, BARS)]], typed);
  check(s.step === 2 && s.holes.length === 3, `stedssøket er nede: reservesøket finner stedet (${s.holes.join(", ")})`);

  // 4. a place nobody knows: a clear message, the spinner stops
  s = await run("ukjent", [[/nominatim/, r => json(r, [])], [/photon/, r => json(r, { features: [] })]], async p => { await p.fill("#in-area", "Xyzzyvik"); await p.click("#suggest"); });
  check(s.step === 1 && !s.busy && /Fant ikke det stedet/.test(s.note), `ukjent sted gir beskjed og stopper: «${s.note}»`);

  // 5. no network at all: words within half a minute, not an endless spinner
  s = await run("nett", [[/nominatim.*search/, r => json(r, [{ lat: "59.92", lon: "10.76" }])]], typed);
  check(s.step === 1 && !s.busy && /Fikk ikke kontakt med kartet/.test(s.note) && s.secs < 30, `kartet svarer ikke: beskjed etter ${s.secs.toFixed(1)} s: «${s.note}»`);

  // 6. everything hangs: still words in the end
  s = await run("allehenger", [[/nominatim/, hang], [/photon/, hang], [/overpass|coffee|mail\.ru/, hang]], typed);
  check(!s.busy && s.step === 1 && s.note && s.secs < 60, `alt henger: søket gir opp etter ${s.secs.toFixed(1)} s med «${s.note}»`);

  // 7. near me: the phone's position, the part of town named, bars around that point
  s = await run("nær", [[/nominatim.*reverse/, r => json(r, { address: { suburb: "Grünerløkka", city: "Oslo" } })], [/overpass-api\.de/, r => json(r, BARS)]], async p => { await p.click("#nearme"); }, { permissions: ["geolocation"], geolocation: { latitude: 59.92011, longitude: 10.76012 } });
  const q = s.log.find(l => /overpass/.test(l)) || "";
  check(s.step === 2 && s.holes.length === 3 && s.area === "Grünerløkka", `«Barer i nærheten» lager ruta rundt mobilen (${s.area}: ${s.holes.join(", ")})`);
  check(/59\.92[,)]/.test(decodeURIComponent(q)) && /10\.76[,)]/.test(decodeURIComponent(q)) && !/59\.9201/.test(decodeURIComponent(q)) && !s.log.some(l => /search/.test(l)), "barene hentes rundt posisjonen, avrundet til ca. 100 m, uten å slå opp et stedsnavn");

  // 8. near me without a name for the place: still works, called «Der jeg står»
  s = await run("nærutennavn", [[/overpass-api\.de/, r => json(r, BARS)]], async p => { await p.click("#nearme"); }, { permissions: ["geolocation"], geolocation: { latitude: 59.92, longitude: 10.76 } });
  check(s.step === 2 && s.area === "Der jeg står", `uten stedsnavn heter runden «${s.area}»`);

  // 9. position refused: a hint that says how to turn it on
  s = await run("nekt", [], async p => { await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, no) => setTimeout(() => no({ code: 1 }), 50); }); await p.click("#nearme"); await wait(400); });
  check(s.step === 1 && /Innstillinger/.test(s.hint), `nektet posisjon gir hjelp: «${s.hint}»`);

  // 9b. in the iOS app the native plugin asks (one iOS question, no «localhost» one from the web view)
  s = await run("native", [[/nominatim.*reverse/, r => json(r, { address: { suburb: "Grünerløkka" } })], [/overpass-api\.de/, r => json(r, BARS)]], async p => {
    await p.evaluate(() => { window.__webAsked = 0; navigator.geolocation.getCurrentPosition = () => { window.__webAsked++; }; });
    await p.click("#nearme");
  }, { initScript: () => { window.Capacitor = { isNativePlatform: () => true, Plugins: { Geolocation: { getCurrentPosition: async () => { window.__nativeAsked = (window.__nativeAsked || 0) + 1; return { coords: { latitude: 59.92, longitude: 10.76 } }; } } } }; } });
  check(s.step === 2 && s.native === 1 && s.web === 0, `i iOS-appen spør bare iOS selv (native ${s.native}, nettleser ${s.web})`);
  s = await run("nativenekt", [], async p => { await p.click("#nearme"); await wait(400); }, { initScript: () => { window.Capacitor = { isNativePlatform: () => true, Plugins: { Geolocation: { getCurrentPosition: async () => { const e = new Error("Location permission request was denied."); e.code = "OS-PLUG-GLOC-0003"; throw e; } } } }; } });
  check(/Innstillinger/.test(s.hint), `nektet i iOS-appen gir hjelp: «${s.hint}»`);

  // 10. typing after using the position turns «near me» off again
  s = await run("skriv", [[/nominatim.*reverse/, r => json(r, { address: { suburb: "Grünerløkka" } })], [/overpass-api\.de/, hang]], async p => {
    await p.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => ok({ coords: { latitude: 59.92, longitude: 10.76 } }); window.__s = suggest; });
    await p.evaluate(() => { draft.near = { lat: 59.92, lon: 10.76, label: "Grünerløkka" }; draft.area = "Grünerløkka"; rerender(); });
    const on = await p.getAttribute("#nearme", "aria-pressed");
    await p.fill("#in-area", "Majorstuen"); await wait(200);
    check(on === "true", "knappen viser at posisjonen er i bruk");
  });
  check(s.pressed === "false", "når du skriver et annet område, slås knappen av med en gang");

  // 11. the button fits at 360 px and is easy to hit
  const ctx = await b.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.age18", "true"); });
  const p = await ctx.newPage(); await p.goto("http://localhost:8080/"); await wait(1000); await p.click("#new"); await wait(700);
  const g = await p.evaluate(() => { const r = document.getElementById("nearme").getBoundingClientRect(), a = document.querySelector(".inputcard").getBoundingClientRect(); return { h: r.height, below: r.top >= a.bottom, ow: document.documentElement.scrollWidth - innerWidth }; });
  check(g.h >= 48 && g.below && g.ow <= 0, "knappen står rett under feltet og er lett å treffe: " + JSON.stringify(g));
  await b.close(); process.exit(fails ? 1 : 0);
})();
