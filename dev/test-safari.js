// An older iPhone (iOS 15-ish): no canvas roundRect, no createImageBitmap, no vibrate, no requestIdleCallback, no Web Share.
// Team photo, tabs, the ceremony and the share picture still work, and nothing throws. Also a check of the CSS Safari needs prefixed.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const fs = require("fs");
const DB = "http://localhost:9000", wait = ms => new Promise(r => setTimeout(r, ms));
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
(async () => {
  // 1. CSS that Safari only reads with -webkit-.
  const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
  const rules = html.match(/[^{}]*\{[^{}]*\}/g) || [];
  const miss = rules.filter(r => (/(^|[;{\s])backdrop-filter:/.test(r) && !/-webkit-backdrop-filter:/.test(r)) || (/(^|[;{\s])user-select:/.test(r) && !/-webkit-user-select:/.test(r))).map(r => r.trim().slice(0, 50));
  check(!miss.length, "backdrop-filter og user-select har -webkit- for Safari " + miss.join(" | "));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1" });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => {
    delete CanvasRenderingContext2D.prototype.roundRect; delete window.createImageBitmap; delete window.requestIdleCallback;
    try { delete Navigator.prototype.vibrate; delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch {}
    localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.dev", '"iosdev"'); localStorage.setItem("pubgolf.team.iosxx", '"t1"');
  });
  const holes = [{ name: "Tilt", drink: "Pils", par: 3 }];
  await put("games/iosxx", { meta: { name: "Iphone", createdAt: Date.now(), holes, mode: "teams", status: "lobby", host: "x", awards: [{ title: "Beste lagbilde", bonus: 2 }] },
    teams: { t1: { name: "Bogeybanden", emoji: "🐸", joinedAt: 1 }, t2: { name: "Skumtoppene", emoji: "🦊", joinedAt: 2 } },
    players: { p1: { name: "Jens", tid: "t1", scores: {}, joinedAt: 1 }, p2: { name: "Kari", tid: "t2", scores: {}, joinedAt: 2 } } });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8080/#g-iosxx"); await wait(1500);
  check(await p.evaluate(() => typeof CanvasRenderingContext2D.prototype.roundRect === "function" && typeof window.createImageBitmap === "undefined"), "oppsettet ligner en eldre iPhone (roundRect lagt til av appen, uten createImageBitmap)");
  // 2. Team photo without createImageBitmap.
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#teamphoto")]); await fc.setFiles(__dirname + "/team1.jpg");
  await p.waitForSelector("#picuse", { timeout: 8000 }).catch(() => {});
  check(await p.$("#picuse"), "lagbildet kan tas uten createImageBitmap");
  if (await p.$("#picuse")) { await p.click("#picuse"); await wait(1500); }
  const ph = await fetch(`${DB}/games/iosxx/photos/t1.json`).then(r => r.json());
  check(ph && /^data:image\/jpeg/.test(ph.img || ""), "bildet blir lagret");
  // 3. A round: start, finish, ceremony, share picture.
  await put("games/iosxx/meta/status", "done"); await put("games/iosxx/players/p1/scores", { 0: 2 }); await put("games/iosxx/players/p2/scores", { 0: 3 });
  await put("games/iosxx/teams/t1/done", true); await put("games/iosxx/teams/t2/done", true);
  await wait(2500);
  let saw = 0; for (let k = 0; k < 30 && await p.$(".ceremony"); k++) { saw++; if (await p.$("#cerclose")) { await p.click("#cerclose"); await wait(1200); break; } await p.locator(".ceremony").click({ force: true, position: { x: 195, y: 500 } }).catch(() => {}); await wait(600); }
  check(saw > 0 && !(await p.$(".ceremony")), "premieutdelingen spilles og lukkes");
  const png = await p.evaluate(async () => (await resultCanvas(data.G)).toDataURL("image/png").length).catch(e => "ERR " + e.message);
  check(typeof png === "number" && png > 20000, "resultatbildet tegnes med appens egen roundRect " + (typeof png === "string" ? png : ""));
  await p.click("#shareresult").catch(() => {}); await wait(1500);
  check(!errs.length && await p.locator(".bsheet img").count() > 0, "uten Web Share åpnes et ark med bildet, klart til å lagres");
  await p.locator(".bsheet button", { hasText: "Lukk" }).click({ timeout: 4000 }).catch(() => p.keyboard.press("Escape")); await wait(900);
  check(!(await p.$("#sheetbg")), "arket lukkes");
  let tabsOk = 0; for (const t of ["teams", "route", "board", "team"]) { if (await p.click(`[data-tab="${t}"]`, { timeout: 4000 }).then(() => 1, () => 0)) tabsOk++; await wait(500); }
  check(tabsOk === 4, `alle fanene kan trykkes (${tabsOk} av 4)`);
  check(!errs.length, "ingen feil gjennom fanene " + errs.join(" | "));
  await b.close(); process.exit(fails ? 1 : 0);
})();
