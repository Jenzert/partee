const { chromium } = require("/opt/node-tools/node_modules/playwright");
// Renders og.png, the link preview picture for group chats. Run: node dev/og.js
const fs=require("fs");const src=fs.readFileSync(__dirname+"/../src/1-core.js","utf8");const a=src.indexOf("const MASCOT = `")+16;const m=src.slice(a,src.indexOf("`",a)).replace('class="mascot"','');
const html=`<!doctype html><html><head><meta charset=utf-8><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,400..900,0..100,0..1;1,9..144,400..900,0..100,0..1&family=Figtree:wght@500;600;700;800&display=swap">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#f2e8d0;font-family:Figtree,sans-serif;color:#16291f;padding:34px}
.card{position:relative;height:100%;border:3px solid #16291f;border-radius:34px;background:#1f6b45;overflow:hidden;box-shadow:0 8px 0 #16291f;
background-image:repeating-linear-gradient(45deg,transparent 0 41px,rgba(255,250,240,.22) 41px 43px,transparent 43px 86px),repeating-linear-gradient(-45deg,transparent 0 41px,rgba(255,250,240,.22) 41px 43px,transparent 43px 86px),conic-gradient(from 45deg at 50% 50%,rgba(0,0,0,.1) 0 25%,transparent 0 50%,rgba(0,0,0,.1) 0 75%,transparent 0);background-size:auto,auto,120px 120px}
.in{position:absolute;inset:16px;border:2px solid #e0ae35;border-radius:22px}
.eyebrow{position:absolute;left:70px;top:62px;font-weight:800;letter-spacing:.32em;font-size:22px;color:#e0ae35}
h1{position:absolute;left:66px;top:104px;font-family:Fraunces;font-weight:800;font-size:122px;line-height:.92;color:#fffaf0;letter-spacing:-.02em;font-variation-settings:"SOFT" 50,"WONK" 1}
h1 em{color:#e0ae35;font-style:italic}
.tag{position:absolute;left:70px;bottom:62px;display:flex;gap:14px}
.tag span{background:#fffaf0;border:2px solid #16291f;border-radius:999px;padding:12px 22px;font-weight:700;font-size:24px;box-shadow:0 3px 0 #16291f}
.m{position:absolute;right:56px;top:96px;width:360px}
.flag{position:absolute;right:66px;top:52px;font-family:Fraunces;font-style:italic;font-weight:800;font-size:44px;color:#fffaf0}
</style></head><body><div class=card><div class=in></div><div class=eyebrow>PARTEE · GOLF- &amp; PILSKLUBB</div>
<h1>Pubgolf<br>med <em>gjengen.</em></h1>
<div class=m>${m}</div>
<div class=tag><span>⛳ Én bar er ett hull</span><span>📱 Hvert lag på sin mobil</span><span>🏆 Live tavle</span></div></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:630}});await p.setContent(html);await p.waitForTimeout(2500);await p.screenshot({path:__dirname+"/../og.png"});await b.close();})();
