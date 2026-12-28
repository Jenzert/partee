// Team ceremony with four teams and a shared silver (v441): the spoon, the team photo, both silvers together, no bronze.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
const photo = "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="#c84"/><circle cx="100" cy="75" r="40" fill="#fd6"/></svg>').toString("base64");
(async () => {
  const holes = [["Tilt", 3], ["Boca", 2], ["Sara", 3]].map(([name, par]) => ({ name, drink: "Pils", par, challenge: { type: "bar", text: "Skål." } }));
  const T = { t1: ["Bogeybanden", "🐸", [2, 2, 2]], t2: ["Skumtoppene", "🦊", [3, 2, 3]], t3: ["Hole in Wine", "🐝", [3, 3, 2]], t4: ["Siste stikk", "🦉", [5, 3, 4]] };
  const teams = {}, players = {};
  for (const [tid, [name, emoji, sc]] of Object.entries(T)) { teams[tid] = { name, emoji, joinedAt: 1, ready: true, hole: 3, done: true, ...(tid === "t4" ? { photo } : {}) }; players[tid + "p"] = { name: "Spiller " + tid, tid, team: name, scores: { ...sc }, joinedAt: 1 }; }
  await put("games/cerlag", { meta: { name: "Lagkveld", createdAt: Date.now(), holes, mode: "teams", status: "done", startedAt: Date.now() - 3600e3, current: 2, host: "hostdev1", awards: [{ title: "Beste lagnavn", bonus: 2, winner: "" }, { title: "Beste lagbilde", bonus: 2, winner: "t4" }] }, teams, players });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); localStorage.setItem("pubgolf.team.cerlag", '"t1"'); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-cerlag");
  const seen = [];
  for (let k = 0; k < 40; k++) { await p.waitForTimeout(400); const t = await p.evaluate(() => document.querySelector(".ceremony")?.innerText.replace(/\s+/g, " ") || ""); if (t && t !== seen[seen.length - 1]) seen.push(t); }
  const at = re => seen.findIndex(t => re.test(t)), fin = seen[seen.length - 1] || "";
  check(at(/TRESKJEEN.*Siste stikk/i) >= 0, "fire lag: sisteplassen får treskjeen");
  check(at(/Beste lagbilde/) >= 0 && /Siste stikk/.test(seen[at(/Beste lagbilde/)]), "«Beste lagbilde» får sitt eget øyeblikk med vinnerlaget");
  check(at(/DELT 2\. PLASS.*Skumtoppene og Hole in Wine/) >= 0, "delt 2. plass vises samlet");
  check(at(/3\. PLASS/) < 0, "ingen egen bronse når to deler sølvet");
  check(/VINNER.*Bogeybanden/i.test(fin) && (fin.match(/🥈/g) || []).length === 2 && !/🥉/.test(fin), "vinnerskjermen: Bogeybanden og to sølv, ingen bronse");
  check(at(/TRESKJEEN/i) < at(/DELT 2/i) && at(/DELT 2/i) < seen.indexOf(fin), "rekkefølge: treskje, sølv, vinner");
  check(!errs.length, "ingen feil på siden" + (errs.length ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
