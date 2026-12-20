// Tegner app-ikonet: en pils der skummet er en golfball, på grønn bakgrunn. Lagres som app/ikon-1024.png; kjør så node app/icons.js.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const R = (i, k = 1) => Math.abs(Math.sin(i * 12.9898 * k + 78.233 * k) * 43758.5453) % 1;
const f = n => n.toFixed(1);
function dimples(cx, cy, r) {
  let out = ""; const N = 420, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = ga * i;
    const x = Math.cos(th) * rad, z = Math.sin(th) * rad, t = -0.5;
    const y2 = y * Math.cos(t) - z * Math.sin(t), z2 = y * Math.sin(t) + z * Math.cos(t);
    if (z2 < 0.05) continue;
    const px = cx + x * r, py = cy - y2 * r, s = r * 0.05, ang = Math.atan2(-y2, x) * 180 / Math.PI;
    const light = Math.max(0, (-x * .5 + y2 * .6 + z2 * .6));
    out += `<g transform="translate(${f(px)} ${f(py)}) rotate(${(ang + 90).toFixed(0)})"><ellipse rx="${f(s * (z2 * .85 + .15))}" ry="${f(s)}" fill="#a3977a" opacity="${(.25 + .6 * z2).toFixed(2)}"/><ellipse cx="${f(-s * .22 * z2)}" rx="${f(s * (z2 * .6 + .08))}" ry="${f(s * .75)}" fill="#f4efe2" opacity="${(.35 + .5 * light).toFixed(2)}"/></g>`;
  }
  return out;
}
function icon(o = {}) {
  const cx = 512, rimY = 372, rimRx = 226, rimRy = 34, bulY = 452, bulH = 242, botY = 862, botH = 176, baseY = 912, ery = 26;
  const halfAt = y => y < bulY ? rimRx + (bulH - rimRx) * Math.sin(((y - rimY) / (bulY - rimY)) * Math.PI / 2) : bulH - (bulH - botH) * ((y - bulY) / (botY - bulY));
  const side = (sgn, y0, y1, inset = 0) => { let d = ""; for (let y = y0; y <= y1; y += 8) d += ` L${f(cx + sgn * (halfAt(y) - inset))} ${f(y)}`; return d; };
  const sideUp = (sgn, y1, y0, inset = 0) => { let d = ""; for (let y = y1; y >= y0; y -= 8) d += ` L${f(cx + sgn * (halfAt(y) - inset))} ${f(y)}`; return d; };
  const outer = `M${f(cx - rimRx)} ${rimY}${side(-1, rimY, botY)} L${f(cx - botH + 4)} ${baseY - 10} A${botH} ${ery} 0 0 0 ${f(cx + botH - 4)} ${baseY - 10} L${f(cx + botH)} ${botY}${sideUp(1, botY, rimY)} Z`;
  const beerBot = botY - 12;
  const beer = `M${f(cx - rimRx + 10)} ${rimY + 6}${side(-1, rimY + 6, beerBot, 11)} A${f(botH - 11)} ${ery - 4} 0 0 0 ${f(cx + botH - 11)} ${beerBot}${sideUp(1, beerBot, rimY + 6, 11)} Z`;
  let stripes = ""; for (let k = -6; k < 12; k++) stripes += `<rect x="${k * 160}" y="-400" width="80" height="2000" fill="#fff" opacity=".03" transform="rotate(30 512 512)"/>`;
  let bokeh = ""; for (let i = 0; i < 14; i++) { const x = R(i, 2) * 1024, y = 60 + R(i, 3) * 380, r = 18 + R(i, 4) * 46; if (Math.abs(x - cx) < 200 && y > 120) continue; bokeh += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#ffcf6e" opacity="${(.05 + R(i, 5) * .07).toFixed(2)}" filter="url(#b8)"/>`; }
  let bubbles = ""; [-.62, -.3, .05, .38, .66].forEach((p, c) => { for (let j = 0; j < 11; j++) { const y = beerBot - 24 - j * 40 - R(c * 11 + j, 6) * 16; if (y < rimY + 70) break; const x = cx + p * (halfAt(y) - 30) + Math.sin(j * 1.1 + c) * 5, r = 1.8 + j * .42; bubbles += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff4cf" fill-opacity=".18" stroke="#fff4cf" stroke-width="1.4" stroke-opacity="${(.85 - j * .05).toFixed(2)}"/>`; } });
  let fizz = ""; for (let i = 0; i < 70; i++) { const y = rimY + 60 + R(i, 9) * (beerBot - rimY - 90), x = cx + (R(i, 10) * 2 - 1) * (halfAt(y) - 26); fizz += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(.8 + R(i, 11) * 1.6)}" fill="#fff6d6" opacity="${(.25 + R(i, 12) * .4).toFixed(2)}"/>`; }
  let drops = ""; for (let i = 0; i < 60; i++) { const y = bulY + 40 + R(i, 13) * (botY - bulY - 70), side_ = R(i, 14) > .5 ? 1 : -1, t = .45 + R(i, 15) * .55, x = cx + side_ * t * (halfAt(y) - 10), s = 2.5 + R(i, 16) * 7.5; drops += `<ellipse cx="${f(x + 1)}" cy="${f(y + s * .45)}" rx="${f(s * .78)}" ry="${f(s)}" fill="#4a2304" opacity=".2"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * .78)}" ry="${f(s)}" fill="#fff5d8" opacity=".3"/><ellipse cx="${f(x - s * .25)}" cy="${f(y - s * .4)}" rx="${f(s * .24)}" ry="${f(s * .3)}" fill="#fff" opacity=".9"/>`; }
  // a trickle of condensation running down
  const trick = `<path d="M${cx - 150} ${bulY + 120} C${cx - 154} ${bulY + 200}, ${cx - 146} ${bulY + 260}, ${cx - 150} ${bulY + 330}" stroke="#fff3cf" stroke-width="7" stroke-linecap="round" fill="none" opacity=".35"/><circle cx="${cx - 150}" cy="${bulY + 334}" r="7" fill="#fff6dc" opacity=".55"/>`;
  const ballR = 148, ballY = rimY - 96, ballX = cx - 6;
  const foamTop = `M${cx - rimRx - 18} ${rimY + 4} C${cx - rimRx - 40} ${rimY - 34}, ${cx - rimRx + 2} ${rimY - 82}, ${cx - rimRx + 62} ${rimY - 66} C${cx - 168} ${rimY - 96}, ${cx - 132} ${rimY - 60}, ${cx - 118} ${rimY - 54} L${cx + 112} ${rimY - 56} C${cx + 136} ${rimY - 64}, ${cx + 170} ${rimY - 96}, ${cx + rimRx - 56} ${rimY - 70} C${cx + rimRx + 6} ${rimY - 84}, ${cx + rimRx + 44} ${rimY - 34}, ${cx + rimRx + 18} ${rimY + 6} Z`;
  const foamFront = `M${cx - rimRx - 18} ${rimY + 2} C${cx - rimRx - 22} ${rimY - 26}, ${cx - 150} ${rimY - 32}, ${cx - 120} ${rimY - 28} C${cx - 60} ${rimY - 12}, ${cx + 60} ${rimY - 14}, ${cx + 118} ${rimY - 30} C${cx + 160} ${rimY - 34}, ${cx + rimRx + 24} ${rimY - 24}, ${cx + rimRx + 18} ${rimY + 6} C${cx + rimRx + 26} ${rimY + 40}, ${cx + rimRx + 28} ${rimY + 78}, ${cx + rimRx + 12} ${rimY + 108} C${cx + rimRx + 2} ${rimY + 124}, ${cx + rimRx - 16} ${rimY + 108}, ${cx + rimRx - 14} ${rimY + 70} C${cx + 120} ${rimY + 86}, ${cx + 60} ${rimY + 66}, ${cx} ${rimY + 78} C${cx - 70} ${rimY + 90}, ${cx - 130} ${rimY + 66}, ${cx - rimRx + 6} ${rimY + 70} C${cx - rimRx - 6} ${rimY + 64}, ${cx - rimRx - 16} ${rimY + 40}, ${cx - rimRx - 18} ${rimY + 2} Z`;
  let foamTex = ""; for (let i = 0; i < 60; i++) { const x = cx + (R(i, 21) * 2 - 1) * (rimRx - 6), y = rimY - 10 + R(i, 22) * 78, r = 1.5 + R(i, 23) * 6.5; if (y > rimY + 66) continue; foamTex += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff" fill-opacity=".5" stroke="#dcc48d" stroke-width="1.2" stroke-opacity=".55"/>`; }
  return `<defs>
  <radialGradient id="bg" cx=".5" cy=".36" r=".85"><stop offset="0" stop-color="${o.bg1 || "#2c8a59"}"/><stop offset=".6" stop-color="${o.bg2 || "#135235"}"/><stop offset="1" stop-color="${o.bg3 || "#062417"}"/></radialGradient>
  <linearGradient id="beer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd257"/><stop offset=".3" stop-color="#f6ad27"/><stop offset=".72" stop-color="#da8212"/><stop offset="1" stop-color="#9a4b06"/></linearGradient>
  <linearGradient id="beerEdge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4f2302" stop-opacity=".6"/><stop offset=".14" stop-color="#4f2302" stop-opacity="0"/><stop offset=".5" stop-color="#ffe9a0" stop-opacity=".14"/><stop offset=".86" stop-color="#4f2302" stop-opacity="0"/><stop offset="1" stop-color="#4f2302" stop-opacity=".7"/></linearGradient>
  <radialGradient id="core" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a3" stop-opacity=".65"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></radialGradient>
  <linearGradient id="glassBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7cf72" stop-opacity=".75"/><stop offset=".5" stop-color="#e9f0d8" stop-opacity=".45"/><stop offset="1" stop-color="#ffffff" stop-opacity=".35"/></linearGradient>
  <radialGradient id="ball" cx=".33" cy=".27" r=".92"><stop offset="0" stop-color="#fff"/><stop offset=".42" stop-color="#fbf8ef"/><stop offset=".76" stop-color="#e4dcc7"/><stop offset=".94" stop-color="#b9ad90"/><stop offset="1" stop-color="#a09477"/></radialGradient>
  <linearGradient id="foamG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffefa"/><stop offset=".6" stop-color="#fbf2dc"/><stop offset="1" stop-color="#ecd6a4"/></linearGradient>
  <linearGradient id="foamTopG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f1e6c8"/></linearGradient>
  <filter id="b4"><feGaussianBlur stdDeviation="4"/></filter><filter id="b8"><feGaussianBlur stdDeviation="8"/></filter><filter id="b20"><feGaussianBlur stdDeviation="20"/></filter><filter id="b50"><feGaussianBlur stdDeviation="50"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .07 0"/></filter>
  <clipPath id="cOuter"><path d="${outer}"/></clipPath><clipPath id="cBeer"><path d="${beer}"/></clipPath>
  <clipPath id="cBall"><circle cx="${ballX}" cy="${ballY}" r="${ballR - 2}"/></clipPath>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>${stripes}${bokeh}<g transform="translate(512 548) scale(1.07) translate(-512 548) translate(0 -1096)">
<ellipse cx="${cx}" cy="600" rx="330" ry="380" fill="#ffb02a" opacity=".2" filter="url(#b50)"/>
<ellipse cx="${cx + 26}" cy="${baseY + 6}" rx="${botH + 90}" ry="30" fill="#02110a" opacity=".6" filter="url(#b20)"/>
<ellipse cx="${cx}" cy="${baseY + 22}" rx="${botH + 40}" ry="22" fill="#ffb02a" opacity=".22" filter="url(#b20)"/>
<path d="${outer}" fill="#0b3a24" opacity=".35"/>
<g clip-path="url(#cBeer)">
  <rect x="0" y="${rimY}" width="1024" height="${beerBot - rimY + 30}" fill="url(#beer)"/>
  <rect x="${cx - bulH}" y="${rimY}" width="${2 * bulH}" height="${beerBot - rimY + 30}" fill="url(#beerEdge)"/>
  <ellipse cx="${cx + 18}" cy="${rimY + 300}" rx="150" ry="230" fill="url(#core)"/>
  ${fizz}${bubbles}
  <ellipse cx="${cx}" cy="${beerBot}" rx="${botH - 11}" ry="${ery - 4}" fill="#7a3a04" opacity=".35"/>
</g>
<g clip-path="url(#cOuter)">
  <rect x="0" y="${beerBot - 4}" width="1024" height="${baseY - beerBot + 20}" fill="url(#glassBase)"/>
  <ellipse cx="${cx}" cy="${beerBot + 6}" rx="${botH - 26}" ry="12" fill="#fff" opacity=".35"/>
  <path d="M${cx - halfAt(rimY + 70) + 30} ${rimY + 70} L${cx - botH + 26} ${botY - 30}" stroke="#fff" stroke-width="30" stroke-linecap="round" opacity=".3" filter="url(#b8)"/>
  <path d="M${cx - halfAt(rimY + 70) + 26} ${rimY + 70} L${cx - botH + 22} ${botY - 30}" stroke="#fffdf4" stroke-width="7" stroke-linecap="round" opacity=".85"/>
  <path d="M${cx + halfAt(rimY + 90) - 22} ${rimY + 90} L${cx + botH - 18} ${botY - 40}" stroke="#fff3c8" stroke-width="12" stroke-linecap="round" opacity=".28" filter="url(#b4)"/>
  ${drops}${trick}
</g>
<path d="${outer}" fill="none" stroke="#fff4dc" stroke-opacity=".55" stroke-width="3.5"/>
<path d="M${cx - botH + 6} ${baseY - 12} A${botH - 6} ${ery - 2} 0 0 0 ${cx + botH - 6} ${baseY - 12}" fill="none" stroke="#fff" stroke-width="4" opacity=".55"/>
<path d="${foamTop}" fill="url(#foamTopG)"/>
<ellipse cx="${ballX + 22}" cy="${ballY + ballR - 34}" rx="${ballR * .92}" ry="30" fill="#a8884a" opacity=".45" filter="url(#b8)"/>
<circle cx="${ballX}" cy="${ballY}" r="${ballR}" fill="url(#ball)"/>
<g clip-path="url(#cBall)">${dimples(ballX, ballY, ballR)}
  <path d="M${ballX + ballR * .5} ${ballY - ballR * .86} A${ballR} ${ballR} 0 0 1 ${ballX + ballR * .99} ${ballY + ballR * .05}" stroke="#fff" stroke-width="9" fill="none" opacity=".5" filter="url(#b4)"/>
</g>
<ellipse cx="${ballX - 52}" cy="${ballY - 80}" rx="46" ry="24" fill="#fff" opacity=".9" transform="rotate(-30 ${ballX - 52} ${ballY - 80})" filter="url(#b8)"/>
<path d="${foamFront}" fill="url(#foamG)"/>
${foamTex}
<path d="M${cx - rimRx - 18} ${rimY + 2} C${cx - rimRx - 22} ${rimY - 26}, ${cx - 150} ${rimY - 32}, ${cx - 120} ${rimY - 28}" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity=".95"/>
<path d="M${cx - rimRx + 2} ${rimY + 66} C${cx - 130} ${rimY + 66}, ${cx - 70} ${rimY + 90}, ${cx} ${rimY + 78}" stroke="#c9a868" stroke-width="3" fill="none" opacity=".5"/>
${o.flag ? `<g transform="rotate(12 ${cx + 150} ${rimY})"><path d="M${cx + 150} ${rimY + 10} L${cx + 150} ${rimY - 270}" stroke="#262620" stroke-width="9" stroke-linecap="round"/><path d="M${cx + 150} ${rimY - 270} C${cx + 200} ${rimY - 282}, ${cx + 232} ${rimY - 240}, ${cx + 272} ${rimY - 248} L${cx + 256} ${rimY - 204} C${cx + 224} ${rimY - 198}, ${cx + 192} ${rimY - 232}, ${cx + 150} ${rimY - 214} Z" fill="#d83b26"/></g>` : ""}
</g><rect width="1024" height="1024" filter="url(#grain)"/>`;
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [k, o] of Object.entries({ [__dirname + "/../app/ikon-1024"]: {} })) { await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${icon(o)}</svg></body>`); await p.screenshot({ path: `${k}.png` }); }
  await b.close();
})();
