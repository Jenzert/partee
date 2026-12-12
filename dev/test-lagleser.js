// «Lagene»-fanen med VoiceOver: lagene er en liste i rekkefølge, lagbildet er én knapp (ikke en knapp i en knapp), og emoji og pynt leses ikke opp. Stor tekst går ikke ut til siden.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const fs=require("fs"),DB="http://localhost:9000";
const put = (p, v) => fetch(`${DB}/${p}.json`, { method: "PUT", body: JSON.stringify(v) });
(async()=>{
const holes = [["Schouskjelleren Mikrobryggeri", 3], ["Boca", 2], ["Sara", 2]].map(([name, par]) => ({ name, drink: "Pils", par }));
await put("games/lagx", { meta: { name: "Lag", createdAt: Date.now(), holes, mode: "teams", status: "live", startedAt: Date.now()-1800e3, host: "x" }, teams: { t1: { name: "Bogeybanden", emoji: "🐸", hole: 1, joinedAt: 1, holeAt: Date.now()-300e3, photo:"data:image/jpeg;base64,"+fs.readFileSync(__dirname+"/team1.jpg").toString("base64") }, t2: { name: "Skumtoppene med veldig langt navn", emoji: "🦊", hole: 2, joinedAt: 2, holeAt: Date.now()-100e3 }, t3:{name:"Hole in Wine",emoji:"🐝",hole:0,joinedAt:3} }, players: { p1: { name: "Ola", tid: "t1", scores: { 0: 3 }, joinedAt: 1 }, p2:{name:"Kari",tid:"t2",scores:{0:2,1:2},joinedAt:2}, p3:{name:"Per",tid:"t3",scores:{},joinedAt:3} } });
const b=await chromium.launch();for(const z of [16,32]){const ctx=await b.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
await ctx.route("**/config.js",r=>r.fulfill({contentType:"text/javascript",body:`window.PARTEE_CONFIG={firebaseUrl:"${DB}"}`}));
await ctx.addInitScript(z=>{localStorage.setItem("pubgolf.tip","true");localStorage.setItem("pubgolf.team.lagx",'"t1"');document.addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent=`html{font-size:${z}px}`;document.head.append(s)})},z);
const p=await ctx.newPage();p.on("pageerror",e=>console.log("ERR",e.message));await p.goto("http://localhost:8080/#g-lagx");await new Promise(r=>setTimeout(r,1500));
await p.click('[data-tab="teams"]');await new Promise(r=>setTimeout(r,800));
if(z===16){const snap=await p.locator(".lteams").ariaSnapshot();
check(/^- list:/.test(snap)&&(snap.match(/- listitem/g)||[]).length===3,"lagene er en liste med tre lag");
check(snap.indexOf("Skumtoppene")<snap.indexOf("Bogeybanden")&&snap.indexOf("Bogeybanden")<snap.indexOf("Hole in Wine"),"lista står i plassrekkefølge");
check(await p.evaluate(()=>![...document.querySelectorAll('[role=button],button')].some(b=>b.parentElement?.closest('[role=button],button'))),"ingen knapp ligger inni en annen knapp");
check(/button "Se lagbildet til Bogeybanden"/.test(snap),"lagbildet er en knapp med navn");
check(!/🦊|🐝|⤢/.test(snap.replace(/button "Se lagbildet[^\n]*/,"")),"emoji og forstørr-tegnet leses ikke opp");
check(/button "Reglene"/.test(await p.locator("#app").ariaSnapshot()),"«Reglene» leses uten emoji");}
const r=await p.evaluate(()=>{const W=innerWidth;const a=document.querySelector("#app");return {out:[...a.querySelectorAll("*")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>W+1||r.left<-1)}).length}});
check(!r.out,(z*100/16)+" %: ingenting på Lagene-fanen går ut til siden");
await ctx.close()}await b.close();process.exit(fails?1:0)})();
