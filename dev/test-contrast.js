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
    if (img) continue;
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
  const run=async name=>{await p.waitForTimeout(1500); for(const x of await p.evaluate(audit)){const k=x.t+"|"+x.cls; if(!all[k]) all[k]={...x,where:name};}};
  await p.goto("http://localhost:8080/"); await run("home");
  await p.goto("http://localhost:8080/#g-lobbyx"); await run("lobby");
  await p.evaluate(()=>localStorage.setItem("pubgolf.team.livexx",'"t1"')); await p.goto("http://localhost:8080/#g-livexx"); await p.reload(); await p.waitForTimeout(800);
  for (const t of ["team","board","route","teams"]) { await p.click(`[data-tab="${t}"]`).catch(()=>{}); await run(t); }
  const list=Object.values(all).sort((a,b)=>a.c-b.c);
  console.log(`${list.length ? "✗" : "✓"} kontrast ${jul ? "jul" : "vanlig"}, ${dark ? "mørk" : "lys"}: ${list.length ? list.length + " tekster under kravet" : "all tekst holder AA"}`); list.slice(0,10).forEach(x=>console.log("   ",x.c,"/",x.need,x.where,JSON.stringify(x.t),x.cls));
  await ctx.close();
}
await fetch(DB+"/games/livexx/meta/jul.json",{method:"PUT",body:"null"});
await b.close();})();
