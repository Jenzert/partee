// Text contrast against the real background (WCAG AA: 4.5, or 3 for large text) on every main screen, normal and jul, light and dark.
// Emoji, disabled buttons and aria-hidden decoration are left out: they are not text anyone needs to read.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const DB="http://localhost:9000";
const audit = () => {
  const parse = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const blend = (fg, bg) => [0, 1, 2].map(i => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
  const out = [];
  const els = [...document.querySelectorAll("body *")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent)) && e.offsetParent !== null && !e.closest("[aria-hidden=true], :disabled, .taken"));
  for (const e of els) {
    const cs = getComputedStyle(e); if (cs.visibility === "hidden") continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    let fg = parse(cs.color); if (!fg) continue;
    let op = 1, bgs = [], img = false;
    for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); op *= +s.opacity; if (s.backgroundImage !== "none" && !/url\(/.test(s.backgroundImage) === false) {} if (s.backgroundImage !== "none") { img = true; } const b = parse(s.backgroundColor); if (b && b[3] > 0) { bgs.push(b); if (b[3] >= 1) break; } if (img) break; }
    if (img) continue; if (op < .05) continue; // not shown yet (the podium rises when it scrolls into view)
    let bg = [255, 255, 255, 1]; for (const b of bgs.reverse()) bg = [...blend(b, bg), 1];
    fg = [...fg.slice(0, 3), fg[3] * op]; const f = blend(fg, bg);
    const L1 = lum(f), L2 = lum(bg), c = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    if (c < need) out.push({ c: +c.toFixed(2), need, t: e.innerText.trim().slice(0, 30), cls: (e.className + "").slice(0, 30) + " <" + (e.parentElement.className + "").slice(0, 25), fg: cs.color, op: +op.toFixed(2) });
  }
  return out;
};
(async()=>{const b=await chromium.launch();
for (const jul of [false,true]) for (const dark of [false,true]) {
  await fetch(DB+"/games/livexx/meta/jul.json",{method:"PUT",body:JSON.stringify(jul)});
  const ctx=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,colorScheme:dark?"dark":"light"});
  await ctx.route("**/config.js",r=>r.fulfill({contentType:"text/javascript",body:`window.PARTEE_CONFIG={firebaseUrl:"${DB}"}`}));
  await ctx.addInitScript(()=>{localStorage.setItem("pubgolf.tip","true");if(location.hash.includes("livexx"))localStorage.setItem("pubgolf.team.livexx",'"t1"')});
  const p=await ctx.newPage(); const all={};
  const run=async name=>{await p.waitForTimeout(1500); await p.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 4000))])); for(const x of await p.evaluate(audit)){const k=x.t+"|"+x.cls; if(!all[k]) all[k]={...x,where:name};}};
  await p.goto("http://localhost:8080/"); await run("home");
  await p.goto("http://localhost:8080/#g-lobbyx"); await run("lobby");
  await p.evaluate(()=>localStorage.setItem("pubgolf.team.livexx",'"t1"')); await p.goto("http://localhost:8080/#g-livexx"); await p.reload(); await p.waitForTimeout(800);
  for (const t of ["team","board","route","teams"]) { await p.click(`[data-tab="${t}"]`).catch(()=>{}); await run(t); }
  // v449: the end of the night: waiting list and «Avslutt» link (host in mål), the host's tie buttons and replay, and «Deres stemme».
  await p.evaluate(()=>localStorage.setItem("pubgolf.dev",'"hostdev1"'));
  await fetch(DB+"/games/livexx/teams/t1.json",{method:"PATCH",body:JSON.stringify({done:true,hole:5})});
  await p.reload(); await p.waitForTimeout(800); await p.click('[data-tab="team"]').catch(()=>{}); await run("i mål");
  await fetch(DB+"/games/livexx/teams/t1.json",{method:"PATCH",body:JSON.stringify({done:false,hole:2})});
  const ph=c=>"data:image/svg+xml;base64,"+Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="${c}"/></svg>`).toString("base64");
  const T={t1:["Bogeybanden","🐸",[2,2],"#c84"],t2:["Skumtoppene","🦊",[3,2],"#48c"],t3:["Hole in Wine","🐝",[3,3],"#8c4"]},teams={},players={};
  for(const [tid,[name,emoji,sc,c]] of Object.entries(T)){teams[tid]={name,emoji,joinedAt:1,ready:true,hole:2,done:true,photo:ph(c)};players[tid+"p"]={name:"Spiller "+tid,tid,team:name,scores:{...sc},joinedAt:1};}
  await fetch(DB+"/games/contx.json",{method:"PUT",body:JSON.stringify({meta:{name:"Lagkveld",jul,createdAt:Date.now(),holes:[{name:"Tilt",drink:"Pils",par:3},{name:"Boca",drink:"Pils",par:2}],mode:"teams",status:"done",startedAt:Date.now()-3600e3,current:1,host:"hostdev1",awards:[{title:"Beste lagbilde",bonus:2,winner:""}]},teams,players,votes:{t2:{0:"t3"},t3:{0:"t2"}}})});
  await p.evaluate(()=>{localStorage.setItem("pubgolf.cer.contx","true");localStorage.removeItem("pubgolf.team.contx")});
  await p.goto("http://localhost:8080/#g-contx"); await p.reload(); await p.waitForTimeout(800); await run("vert etter runden");
  await p.click('.hostpick [data-t="t3"]').catch(()=>{}); await run("vert valgte");
  await fetch(DB+"/games/contx/meta/awards/0/winner.json",{method:"PUT",body:'""'});
  await fetch(DB+"/games/contx/votes/t1.json",{method:"PUT",body:JSON.stringify({0:"t2"})});
  await p.evaluate(()=>localStorage.setItem("pubgolf.team.contx",'"t1"')); await p.reload(); await p.waitForTimeout(800); await run("deres stemme");
  await p.evaluate(()=>localStorage.removeItem("pubgolf.dev"));
  const list=Object.values(all).sort((a,b)=>a.c-b.c);
  console.log(`${list.length ? "✗" : "✓"} kontrast ${jul ? "jul" : "vanlig"}, ${dark ? "mørk" : "lys"}: ${list.length ? list.length + " tekster under kravet" : "all tekst holder AA"}`); list.slice(0,10).forEach(x=>console.log("   ",x.c,"/",x.need,x.where,JSON.stringify(x.t),x.cls,x.fg,x.op));
  await ctx.close();
}
await fetch(DB+"/games/livexx/meta/jul.json",{method:"PUT",body:"null"});
await b.close();})();
