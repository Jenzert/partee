// On a 320px phone, short text must never end in «…» and no placeholder may be cut. Long team names may shrink; «Bogeyba…» may not (v433, v434).
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const scan = () => {
  const out = [];
  document.querySelectorAll("body *").forEach(e => {
    if (e.offsetParent === null || e.closest("[aria-hidden=true], .sr-only")) return;
    const cs = getComputedStyle(e), t = (e.innerText || "").trim();
    if (cs.textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 3 && t && t.length <= 22) out.push(JSON.stringify(t));
  });
  document.querySelectorAll("input[placeholder]").forEach(i => {
    if (i.offsetParent === null) return; const c = document.createElement("canvas").getContext("2d"), cs = getComputedStyle(i); c.font = cs.font;
    if (c.measureText(i.placeholder).width > i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 1) out.push("plassholder " + JSON.stringify(i.placeholder));
  });
  return [...new Set(out)];
};
const settle = p => p.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 3000))]));
(async () => {
  const b = await chromium.launch();
  await fetch(`${DB}/games/refx.json`, { method: "PUT", body: require("fs").readFileSync(__dirname + "/refx.json", "utf8") });
  for (const [gid, tabs] of [["", []], ["lobbyx", []], ["livexx", ["team", "board", "route", "teams"]], ["refx", ["ref", "board", "route", "players"]]]) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
    await ctx.addInitScript(g => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); if (g === "livexx") localStorage.setItem("pubgolf.team.livexx", '"t1"'); }, gid);
    const p = await ctx.newPage(); await p.goto("http://localhost:8080/" + (gid ? "#g-" + gid : "")); await p.waitForTimeout(1300);
    const found = [];
    if (!gid) { found.push(...await p.evaluate(scan)); await p.click("#new"); await p.waitForTimeout(800); }
    for (const t of tabs.length ? tabs : [null]) { if (t) { await p.click(`[data-tab="${t}"]`).catch(() => {}); await p.waitForTimeout(900); } await settle(p); found.push(...(await p.evaluate(scan)).map(x => (t || "") + " " + x)); }
    check(!found.length, `320 px, ${gid || "forside og ny runde"}: ingen kort tekst kuttes${found.length ? " (" + [...new Set(found)].slice(0, 4).join(", ") + ")" : ""}`);
    await ctx.close();
  }
  await b.close();
})();
