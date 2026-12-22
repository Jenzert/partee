// Live check of the route finder against the real map servers (needs internet; run on a Mac: node dev/live-ruter.js).
// It runs the app's own code from src/ for typed areas in several cities and for a position, and prints what came back.
const fs = require("fs"), path = require("path");
const src = f => fs.readFileSync(path.join(__dirname, "../src", f), "utf8");
const grab = (s, start, endRe) => { const i = s.indexOf(start); if (i < 0) throw new Error("fant ikke " + start); const rest = s.slice(i); const m = rest.slice(start.length).search(endRe); return rest.slice(0, m < 0 ? undefined : start.length + m); };
const core = src("1-core.js"), views = src("3-views.js");
const code = [
  grab(core, "function km(a, b) {", /\n}\n/) + "\n}",
  grab(core, "function orderRoute(stops) {", /\n}\n/) + "\n}",
  grab(views, "const osmUte =", /\n/),
  grab(views, "const OVERPASS =", /\n\/\/ Outside claude\.ai/),
  grab(views, "async function osmSuggest(d) {", /\n}\n/) + "\n}",
  'const HERE = "Der jeg står"; const nearOn = d => !!d?.near && d.area.trim() === d.near.label;',
].join("\n");
const fn = new Function(code + "\nreturn { osmSuggest, placeName, orderRoute };");
const { osmSuggest, placeName, orderRoute } = fn();
const AREAS = ["Grünerløkka", "Løkka", "Majorstuen", "Grønland, Oslo", "Aker Brygge", "Bergen sentrum", "Bryggen", "Solsiden, Trondheim", "Tromsø", "Stavanger sentrum", "Kristiansand", "Fredrikstad", "Nørrebro, København", "Södermalm", "Schouskjelleren", "Xyzzyvik"];
(async () => {
  let bad = 0;
  for (const area of AREAS) {
    const t0 = Date.now();
    try {
      const r = await osmSuggest({ area, count: 6, price: "blandet", ute: false });
      const s = ((Date.now() - t0) / 1000).toFixed(1);
      const ok = r.pubs.length >= 3;
      if (!ok) bad++;
      console.log(`${ok ? "✓" : "✗"} ${area}: ${r.pubs.length} barer på ${s} s — ${orderRoute(r.pubs).map(p => p.name).join(", ")}`);
    } catch (e) { const s = ((Date.now() - t0) / 1000).toFixed(1); const exp = area === "Xyzzyvik" && e.code === "noplace"; if (!exp) bad++; console.log(`${exp ? "✓" : "✗"} ${area}: ${e.code || e.message} etter ${s} s`); }
  }
  for (const [lab, c] of [["Posisjon Youngstorget", { lat: 59.91524, lon: 10.74933 }], ["Posisjon Torgallmenningen", { lat: 60.39299, lon: 5.32415 }]]) {
    const t0 = Date.now();
    try {
      const name = await placeName(c);
      const r = await osmSuggest({ area: name || "Der jeg står", near: { ...c, label: name || "Der jeg står" }, count: 6, price: "blandet" });
      const ok = r.pubs.length >= 3; if (!ok) bad++;
      console.log(`${ok ? "✓" : "✗"} ${lab} («${name}»): ${r.pubs.length} barer på ${((Date.now() - t0) / 1000).toFixed(1)} s — ${r.pubs.map(p => p.name).join(", ")}`);
    } catch (e) { bad++; console.log(`✗ ${lab}: ${e.code || e.message}`); }
  }
  console.log(bad ? `${bad} feil` : "Alt virket");
})();
