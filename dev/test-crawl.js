// Taps every button on every tab in team and referee mode (one fresh page per tap) and fails on any page error.
// v419 found a button that threw; this keeps the next one from slipping through.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000";
const SKIP = /slett|avslutt|forlat|nullstill|kast|del lenken|sharebtn|kamera|bilde|last opp/i;
(async () => {
  const b = await chromium.launch(); let bad = 0;
  await fetch(`${DB}/games/refx.json`, { method: "PUT", body: require("fs").readFileSync(__dirname + "/refx.json", "utf8") });
  for (const [gid, tabs] of [["livexx", ["team", "board", "route", "teams"]], ["refx", ["ref", "board", "route", "players"]]]) {
    for (const tab of tabs) {
      let i = 0, n = 99;
      while (i < n && i < 60) {
        const snap = await fetch(`${DB}/games/${gid}.json`).then(r => r.json());
        const ctx = await b.newContext({ viewport: { width: 360, height: 700 }, isMobile: true, hasTouch: true });
        await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
        await ctx.addInitScript(g => { localStorage.setItem("pubgolf.team." + g, '"t1"'); localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"hostdev1"'); }, gid);
        const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.dismiss());
        await p.goto("http://localhost:8080/#g-" + gid); await p.waitForTimeout(900);
        await p.click(`[data-tab="${tab}"]`, { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(400);
        const btns = await p.$$("#app button:visible, #app [data-lvl]:visible, #app summary:visible");
        n = btns.length; const bt = btns[i];
        let label = "";
        if (bt) {
          label = ((await bt.getAttribute("id")) || "") + " " + ((await bt.innerText().catch(() => "")) || (await bt.getAttribute("aria-label")) || "").slice(0, 30).replace(/\n/g, " ");
          if (!SKIP.test(label)) {
            await bt.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(500);
            const subs = await p.$$(".sheet button:visible");
            for (const s of subs.slice(0, 8)) { const l = (await s.innerText().catch(() => "")) + (await s.getAttribute("id")); if (SKIP.test(l)) continue; await s.click({ timeout: 800 }).catch(() => {}); await p.waitForTimeout(250); }
          }
        }
        if (errs.length) bad++, console.log(`✗ ${gid}/${tab} #${i} [${label}] ${errs.join(" | ")}`);
        await ctx.close();
        await fetch(`${DB}/games/${gid}.json`, { method: "PUT", body: JSON.stringify(snap) });
        i++;
      }
      console.log(`${bad ? "✗" : "✓"} ${gid}/${tab}: ${n} knapper uten sidefeil`);
    }
  }
  await b.close();
})();
