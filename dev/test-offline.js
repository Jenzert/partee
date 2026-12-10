// A team in a basement bar: sips, a cheer, a vote, the next hole and an album photo all without network.
// Everything must reach the server once the network is back, and the messages must not claim it was sent.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB = "http://localhost:9000", check = (ok, t) => console.log((ok ? "✓ " : "✗ ") + t);
const get = p => fetch(`${DB}/games/livexx/${p}.json`).then(r => r.json());
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAALklEQVR4nO3NMQEAMAgAoLlcJjGdUa3g5wMFiMp+F/7JKhaLxWKxWCwWi8XilQHhogFyeHe0rgAAAABJRU5ErkJggg==", "base64");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"${DB}"}` }));
  await ctx.addInitScript(() => { localStorage.setItem("pubgolf.tip", "true"); localStorage.setItem("pubgolf.team.livexx", '"t1"'); });
  const p = await ctx.newPage(), errs = [], toasts = new Set(); p.on("pageerror", e => errs.push(e.message));
  await p.exposeFunction("__t", t => toasts.add(t));
  await p.addInitScript(() => { new MutationObserver(() => { const t = document.querySelector(".toast:not([hidden])"); if (t) window.__t(t.innerText.replace(/\n/g, " ")); }).observe(document, { subtree: true, childList: true, characterData: true }); });
  await p.goto("http://localhost:8080/#g-livexx"); await p.waitForTimeout(1500);
  const hole0 = (await get("teams/t1")).hole, feed0 = Object.keys(await get("feed") || {}).length;
  await ctx.setOffline(true);
  for (let k = 0; k < 2; k++) { await p.locator(".stepper button:last-child").nth(k).click(); await p.waitForTimeout(300); }
  await p.locator("[data-cheer]").first().click(); await p.waitForTimeout(600);
  check([...toasts].some(t => /Ropet sendes når nettet er tilbake/.test(t)) && ![...toasts].some(t => /Sendt til de andre/.test(t)), "ropet sier at det sendes senere");
  await p.click('[data-tab="board"]'); await p.waitForTimeout(600); await p.locator("[data-vote]").first().click(); await p.waitForTimeout(500);
  await p.click('[data-tab="team"]'); await p.waitForTimeout(600);
  await p.locator("#finish").click(); await p.waitForTimeout(400); if (await p.locator("#finish").count()) await p.locator("#finish").click().catch(() => {});
  await p.waitForTimeout(1200); await p.locator("button:has-text('Vi går')").click().catch(() => {}); await p.waitForTimeout(1000);
  const fc = p.waitForEvent("filechooser", { timeout: 3000 }).catch(() => null);
  await p.locator("button:has-text('Ta bilde')").first().click().catch(() => {}); const ch = await fc;
  if (ch) { await ch.setFiles({ name: "bar.png", mimeType: "image/png", buffer: PNG }); await p.waitForTimeout(1500); }
  check(!!ch && [...toasts].some(t => /album\. Sendes når nettet er tilbake/.test(t)), "albumbildet sier at det sendes senere");
  const pill = await p.evaluate(() => { const e = document.getElementById("netpill"); return e && !e.hidden ? e.innerText : ""; });
  check(/Jens og Ola/.test(pill) && /ropet/.test(pill) && /stemmen/.test(pill) && /bildet/.test(pill), "nett-varselet nevner slurker, rop, stemme og bilde");
  await ctx.setOffline(false); await p.waitForTimeout(7000);
  const t1 = await get("teams/t1"), votes = await get("votes"), photos = await get("photos") || {}, feed = Object.values(await get("feed") || {});
  check(t1.hole === hole0 + 1, `laget kom videre til neste hull (${hole0} → ${t1.hole})`);
  check(votes?.t1 && Object.keys(votes.t1).length, "stemmen kom fram");
  check(Object.keys(photos).some(k => k.startsWith("t1~")), "albumbildet kom fram");
  check(feed.some(f => f.kind === "cheer") && feed.length > feed0, "ropet kom fram");
  check(!Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem("pubgolf.outbox") || "{}"))).length, "ingenting venter igjen på telefonen");
  check(!errs.length, "ingen sidefeil" + (errs[0] ? " (" + errs[0] + ")" : ""));
  await b.close();
})();
