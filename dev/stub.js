// Stand-in for the claude.ai artifact runtime: db (in memory, onSnapshot), user, sample.
(() => {
  const docs = new Map(), subs = new Set();
  const parent = p => p.split("/").slice(0, -1).join("/");
  const fire = () => subs.forEach(s => s());
  const snapDoc = p => ({ exists: docs.has(p), data: () => structuredClone(docs.get(p)) });
  const DB = {
    doc(p) { return {
      onSnapshot(cb) { const s = () => cb(snapDoc(p)); subs.add(s); setTimeout(s, 30); return () => subs.delete(s); },
      async set(d) { await new Promise(r => setTimeout(r, 60)); docs.set(p, structuredClone(d)); fire(); },
      async delete() { await new Promise(r => setTimeout(r, 60)); docs.delete(p); fire(); },
    }; },
    collection(c) { const q = {
      orderBy() { return q; }, limit() { return q; },
      onSnapshot(cb) { const s = () => cb({ docs: [...docs.keys()].filter(k => parent(k) === c).map(k => ({ id: k.split("/").pop(), data: () => structuredClone(docs.get(k)) })) }); subs.add(s); setTimeout(s, 30); return () => subs.delete(s); },
    }; return q; },
  };
  const sample = async () => ({ text: "" });
  sample.json = async () => { await new Promise(r => setTimeout(r, 900)); return { comment: "En fin runde på Løkka.", pubs: [
    { name: "Schouskjelleren", address: "Trondheimsveien 2", lat: 59.9187, lon: 10.7605, pils: 89, drink: "Husets IPA", why: "Brygger eget øl i kjelleren", par: 3, note: "Mikrobryggeri i hvelv" },
    { name: "Café Sara", address: "Torggata 36", lat: 59.9171, lon: 10.7521, pils: 92, drink: "Pils 0,5", why: "Klassisk og rimelig", par: 3, note: "Stor uteservering" },
    { name: "Bar Boca", address: "Thorvald Meyers gate 30", lat: 59.9229, lon: 10.7584, pils: 110, drink: "Margarita", why: "Kjent for drinkene", par: 2, note: "Liten retrobar" },
    { name: "Tilt", address: "Thorvald Meyers gate 2", lat: 59.9193, lon: 10.7591, pils: 98, drink: "Pils 0,4", why: "Spill flipper mens du drikker", par: 2, note: "Flipperbar" },
    { name: "Bortenfor", address: "Grünersgate 1", lat: 59.9215, lon: 10.7558, pils: null, drink: "Shot", why: "Husets shot", par: 1, note: "Koselig kjellerbar" } ] }; };
  window.claude = { use: async n => n === "db" ? DB : n === "user" ? { can: async () => true, isOwner: () => true } : n === "sample" ? sample : null };
})();
