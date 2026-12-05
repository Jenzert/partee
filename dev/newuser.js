const { chromium } = require("/opt/node-tools/node_modules/playwright");
(async()=>{const b=await chromium.launch();
for (const g of ["lobbyx","livexx"]) {const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
await ctx.route("**/config.js", r => r.fulfill({ contentType: "text/javascript", body: `window.PARTEE_CONFIG={firebaseUrl:"http://localhost:9000"}` }));
const p=await ctx.newPage();await p.goto("http://localhost:8080/#g-"+g);await p.waitForTimeout(1800);
await p.screenshot({path:`dev/shots/new-${g}.png`});await p.screenshot({path:`dev/shots/new-${g}-full.png`,fullPage:true});}
await b.close();})();
