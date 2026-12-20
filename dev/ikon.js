// Tegner app-ikonet: en pils der skummet er en golfball, på mørk green. Lagres som app/ikon-1024.png; kjør så node app/icons.js.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const rnd = (i, k = 1) => Math.abs(Math.sin(i * 12.9898 * k + 78.233) * 43758.5453) % 1;
// dimples: fibonacci sphere gives an even, natural pattern; tilt it toward the viewer
function dimples(cx, cy, r, clipY) {
  let out = ""; const N = 340, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = ga * i;
    let x = Math.cos(th) * rad, z = Math.sin(th) * rad;
    const t = -0.45, y2 = y * Math.cos(t) - z * Math.sin(t), z2 = y * Math.sin(t) + z * Math.cos(t);
    if (z2 < 0.08) continue;
    const px = cx + x * r, py = cy - y2 * r; if (py > clipY) continue;
    const s = r * 0.052, fx = Math.sqrt(Math.max(0, 1 - x * x)), fy = Math.sqrt(Math.max(0, 1 - y2 * y2));
    const ang = Math.atan2(-y2, x) * 180 / Math.PI;
    const rx = s * (0.35 + 0.65 * Math.hypot(fx * Math.cos(ang * Math.PI / 180), Math.sin(ang * Math.PI / 180))), ry = s;
    out += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${(ang + 90).toFixed(0)})" opacity="${(0.25 + z2 * 0.75).toFixed(2)}"><ellipse rx="${(s * z2 + s * .2).toFixed(2)}" ry="${ry.toFixed(2)}" fill="#b4a98c"/><ellipse cx="${(-s * .18).toFixed(2)}" rx="${(s * z2 * .7 + s * .1).toFixed(2)}" ry="${(ry * .78).toFixed(2)}" fill="#e9e2cf"/></g>`;
  }
  return out;
}
function icon(o = {}) {
  const cx = 512, top = 395, bot = 905, wt = 236, wb = 182, bulgeY = top + 95, bulge = 16, base = 46, br = 150, by = top - 66;
  const half = y => y < bulgeY ? wt + bulge * ((y - top) / (bulgeY - top)) : (wt + bulge) - (wt + bulge - wb) * ((y - bulgeY) / (bot - bulgeY));
  const outer = `M${cx - wt} ${top} C${cx - wt - 6} ${top + 50}, ${cx - wt - bulge} ${bulgeY - 30}, ${cx - wt - bulge} ${bulgeY} L${cx - wb} ${bot - 30} Q${cx - wb + 2} ${bot} ${cx - wb + 32} ${bot} L${cx + wb - 32} ${bot} Q${cx + wb - 2} ${bot} ${cx + wb} ${bot - 30} L${cx + wt + bulge} ${bulgeY} C${cx + wt + bulge} ${bulgeY - 30}, ${cx + wt + 6} ${top + 50}, ${cx + wt} ${top} Z`;
  const ins = 11, bb = bot - base;
  const inner = `M${cx - wt + ins} ${top} C${cx - wt + ins - 6} ${top + 50}, ${cx - wt - bulge + ins} ${bulgeY - 30}, ${cx - wt - bulge + ins} ${bulgeY} L${cx - half(bb) + ins} ${bb - 16} Q${cx - half(bb) + ins + 4} ${bb} ${cx - half(bb) + ins + 26} ${bb} L${cx + half(bb) - ins - 26} ${bb} Q${cx + half(bb) - ins - 4} ${bb} ${cx + half(bb) - ins} ${bb - 16} L${cx + wt + bulge - ins} ${bulgeY} C${cx + wt + bulge - ins} ${bulgeY - 30}, ${cx + wt - ins + 6} ${top + 50}, ${cx + wt - ins} ${top} Z`;
  let stripes = ""; for (let k = -6; k < 12; k++) stripes += `<rect x="${k * 150}" y="-400" width="75" height="2000" fill="#fff" opacity=".035" transform="rotate(32 512 512)"/>`;
  let bubbles = ""; [-.55, -.2, .25, .6].forEach((f, c) => { for (let j = 0; j < 9; j++) { const y = bb - 30 - j * 48 - rnd(c * 9 + j) * 20; if (y < top + 70) break; const x = cx + f * half(y) * .8 + Math.sin(j * 1.3 + c) * 5; bubbles += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(2 + j * .45).toFixed(1)}" fill="none" stroke="#fff3c4" stroke-width="1.6" opacity="${(.75 - j * .05).toFixed(2)}"/>`; } });
  let drops = ""; for (let i = 0; i < 46; i++) { const y = bulgeY + 30 + rnd(i, 3) * (bot - bulgeY - 70), sx = (rnd(i, 7) * 2 - 1), x = cx + sx * (half(y) - 22), s = 3 + rnd(i, 11) * 7; if (Math.abs(sx) < .25 && rnd(i, 5) > .4) continue; drops += `<ellipse cx="${x.toFixed(0)}" cy="${(y + s * .35).toFixed(0)}" rx="${(s * .8).toFixed(1)}" ry="${s.toFixed(1)}" fill="#5a2c05" opacity=".22"/><ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(s * .8).toFixed(1)}" ry="${s.toFixed(1)}" fill="#fff6dc" opacity=".38"/><circle cx="${(x - s * .25).toFixed(1)}" cy="${(y - s * .35).toFixed(1)}" r="${(s * .25).toFixed(1)}" fill="#fff" opacity=".85"/>`; }
  // foam: a crown that overflows the rim a little, with a drip on the right
  const ft = top - 30, fb = top + 64;
  const foam = `M${cx - wt - 14} ${top + 8} C${cx - wt - 34} ${top - 30}, ${cx - wt + 6} ${top - 74}, ${cx - wt + 58} ${top - 56} C${cx - 140} ${top - 70}, ${cx - 150} ${top - 18}, ${cx - 70} ${top - 14} C${cx - 20} ${top - 2}, ${cx + 30} ${top - 6}, ${cx + 80} ${top - 16} C${cx + 160} ${top - 22}, ${cx + 150} ${top - 76}, ${cx + wt - 52} ${top - 58} C${cx + wt + 8} ${top - 74}, ${cx + wt + 36} ${top - 24}, ${cx + wt + 14} ${top + 10} C${cx + wt + 20} ${top + 40}, ${cx + wt + 24} ${top + 70}, ${cx + wt + 10} ${top + 96} C${cx + wt + 2} ${top + 112}, ${cx + wt - 14} ${top + 96}, ${cx + wt - 12} ${fb + 8} C${cx + 120} ${fb + 14}, ${cx + 90} ${fb - 8}, ${cx + 30} ${fb + 4} C${cx - 40} ${fb + 16}, ${cx - 90} ${fb - 6}, ${cx - 150} ${fb + 6} C${cx - 200} ${fb + 12}, ${cx - wt} ${fb}, ${cx - wt - 4} ${fb - 6} Z`;
  let fb_ = ""; for (let i = 0; i < 34; i++) { const x = cx + (rnd(i, 13) * 2 - 1) * (wt - 10), y = top + 6 + rnd(i, 17) * 50, s = 2 + rnd(i, 19) * 6; fb_ += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="none" stroke="#e3cf9f" stroke-width="1.4" opacity=".7"/>`; }
  return `<defs>
    <radialGradient id="bg" cx=".5" cy=".38" r=".85"><stop offset="0" stop-color="${o.bg1 || "#2f8a5b"}"/><stop offset=".65" stop-color="${o.bg2 || "#145036"}"/><stop offset="1" stop-color="${o.bg3 || "#08291a"}"/></radialGradient>
    <linearGradient id="beer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf52"/><stop offset=".35" stop-color="#f3a826"/><stop offset=".75" stop-color="#d77f12"/><stop offset="1" stop-color="#9d4f07"/></linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c2a03" stop-opacity=".55"/><stop offset=".16" stop-color="#5c2a03" stop-opacity="0"/><stop offset=".55" stop-color="#fff0b0" stop-opacity=".12"/><stop offset=".84" stop-color="#5c2a03" stop-opacity="0"/><stop offset="1" stop-color="#5c2a03" stop-opacity=".65"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffe08a" stop-opacity=".55"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>
    <linearGradient id="baseg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c869" stop-opacity=".7"/><stop offset="1" stop-color="#fff2cc" stop-opacity=".35"/></linearGradient>
    <radialGradient id="ball" cx=".34" cy=".28" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#faf6ec"/><stop offset=".78" stop-color="#e2d9c3"/><stop offset="1" stop-color="#a99d80"/></radialGradient>
    <linearGradient id="foam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffef9"/><stop offset=".55" stop-color="#fbf3df"/><stop offset="1" stop-color="#efdcb0"/></linearGradient>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0"/></filter>
    <filter id="blur16"><feGaussianBlur stdDeviation="16"/></filter><filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter><filter id="blur40"><feGaussianBlur stdDeviation="40"/></filter>
    <clipPath id="bc"><circle cx="${cx}" cy="${by}" r="${br - 3}"/></clipPath><clipPath id="gi"><path d="${inner}"/></clipPath><clipPath id="go"><path d="${outer}"/></clipPath>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>${stripes}<ellipse cx="512" cy="560" rx="360" ry="400" fill="${o.glow || "#ffb32e"}" opacity="${o.glowA ?? .2}" filter="url(#blur40)"/><g transform="translate(512 ${o.ty ?? 586}) scale(${o.sc ?? 1.06}) translate(-512 -560)">
  <ellipse cx="${cx}" cy="${bot + 40}" rx="330" ry="70" fill="#ffd36b" opacity=".07" filter="url(#blur40)"/>
  <ellipse cx="${cx + 30}" cy="${bot + 10}" rx="${wb + 80}" ry="26" fill="#03130a" opacity=".55" filter="url(#blur16)"/>
  <path d="${outer}" fill="#fff6dc" opacity=".14"/>
  <g clip-path="url(#go)"><rect x="0" y="${bb - 6}" width="1024" height="${base + 10}" fill="url(#baseg)"/><ellipse cx="${cx}" cy="${bb + 4}" rx="${wb - 30}" ry="10" fill="#fff" opacity=".35"/></g>
  <g clip-path="url(#gi)">
    <rect x="0" y="${top}" width="1024" height="${bb - top}" fill="url(#beer)"/>
    <rect x="${cx - wt - bulge}" y="${top}" width="${2 * (wt + bulge)}" height="${bb - top}" fill="url(#edge)"/>
    <ellipse cx="${cx + 20}" cy="${top + 300}" rx="150" ry="210" fill="url(#glow)"/>
    ${bubbles}
  </g>
  <g clip-path="url(#go)">
    <path d="M${cx - wt + 34} ${top + 60} L${cx - wb + 26} ${bot - 54}" stroke="#fffaf0" stroke-width="26" stroke-linecap="round" opacity=".5" filter="url(#blur6)"/>
    <path d="M${cx - wt + 30} ${top + 60} L${cx - wb + 22} ${bot - 54}" stroke="#fffaf0" stroke-width="7" stroke-linecap="round" opacity=".75"/>
    <path d="M${cx - wt + 78} ${top + 120} L${cx - wb + 62} ${bot - 300}" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" opacity=".35"/>
    <path d="M${cx + wt - 20} ${top + 110} L${cx + wb - 16} ${bot - 70}" stroke="#fffaf0" stroke-width="10" stroke-linecap="round" opacity=".22"/>
    ${drops}
  </g>
  <path d="${outer}" fill="none" stroke="#fff6e0" stroke-opacity=".55" stroke-width="4"/>
  <ellipse cx="${cx + 18}" cy="${by + br - 18}" rx="${br * .95}" ry="34" fill="#9c7d3e" opacity=".35" filter="url(#blur16)"/>
  <clipPath id="bt"><rect x="0" y="0" width="1024" height="${top + 30}"/></clipPath><g clip-path="url(#bt)"><circle cx="${cx}" cy="${by}" r="${br}" fill="url(#ball)"/>
  <g clip-path="url(#bc)">${dimples(cx, by, br, top + 16)}</g>
  <path d="M${cx + br * .62} ${by - br * .78} A${br} ${br} 0 0 1 ${cx + br * .98} ${by + br * .1}" stroke="#ffffff" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>
  <ellipse cx="${cx - 54}" cy="${by - 82}" rx="40" ry="20" fill="#fff" opacity=".85" transform="rotate(-30 ${cx - 54} ${by - 82})" filter="url(#blur6)"/></g>
  <path d="${foam}" fill="url(#foam)"/>
  ${fb_}
  <path d="M${cx - wt - 14} ${top + 8} C${cx - wt - 34} ${top - 30}, ${cx - wt + 6} ${top - 74}, ${cx - wt + 58} ${top - 56}" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>
  <path d="M${cx - 70} ${top - 14} C${cx - 20} ${top - 2}, ${cx + 30} ${top - 6}, ${cx + 80} ${top - 16}" stroke="#d9c38f" stroke-width="5" fill="none" opacity=".45"/>
  ${o.flag === false ? "" : `<g transform="rotate(14 ${cx + 150} ${top + 20})"><path d="M${cx + 150} ${top + 30} L${cx + 150} ${top - 250}" stroke="#2a2a22" stroke-width="9" stroke-linecap="round"/><path d="M${cx + 150} ${top - 250} C${cx + 200} ${top - 262}, ${cx + 230} ${top - 220}, ${cx + 268} ${top - 228} L${cx + 252} ${top - 186} C${cx + 222} ${top - 180}, ${cx + 190} ${top - 214}, ${cx + 150} ${top - 196} Z" fill="#d83b26"/><path d="M${cx + 150} ${top - 250} C${cx + 200} ${top - 262}, ${cx + 230} ${top - 220}, ${cx + 268} ${top - 228}" stroke="#ff7a5c" stroke-width="4" fill="none" opacity=".6"/></g><path d="M${cx + 128} ${top + 6} q22 -16 46 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>`}
  </g><rect width="1024" height="1024" filter="url(#grain)"/>`;
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [k, o] of Object.entries({ [__dirname + "/../app/ikon-1024"]: { bg1: "#1c5a3c", bg2: "#0d3324", bg3: "#04140c", flag: false } })) { await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${icon(o)}</svg></body>`); await p.screenshot({ path: `${k}.png` }); }
  await b.close();
})();
