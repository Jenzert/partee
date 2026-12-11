// Lager App Store-ikonet (1024 px, uten gjennomsiktighet) og oppstartsbildet (2732 px) fra samme tegning som icon.png.
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const { execFileSync } = require("child_process");
const A = __dirname + "/ios/App/App/Assets.xcassets";
const flag = `<circle cx="32" cy="32" r="22" fill="none" stroke="#e0ae35" stroke-width="1.6"/><ellipse cx="30" cy="46" rx="11" ry="3" fill="#e0ae35"/><path d="M28 46V18" stroke="#fbf3dc" stroke-width="3.4" stroke-linecap="round"/><path d="M28 18l14 6-14 6z" fill="#cf4630"/>`;
(async () => {
  const b = await chromium.launch();
  let p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.setContent(`<body style="margin:0;background:#1f6b45"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="1024" height="1024"><rect width="64" height="64" fill="#1f6b45"/>${flag}</svg></body>`);
  await p.screenshot({ path: A + "/AppIcon.appiconset/AppIcon-512@2x.png", omitBackground: false });
  p = await b.newPage({ viewport: { width: 2732, height: 2732 } });
  await p.setContent(`<body style="margin:0;background:#f2e8d0;display:grid;place-items:center;height:2732px"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="520" height="520"><rect width="64" height="64" rx="14" fill="#1f6b45"/>${flag}</svg></body>`);
  for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) await p.screenshot({ path: A + "/Splash.imageset/" + f });
  await b.close();
  // Apple avviser ikoner med alfakanal.
  execFileSync("python3", ["-c", `from PIL import Image\nfor f in ["${A}/AppIcon.appiconset/AppIcon-512@2x.png"]:\n  Image.open(f).convert("RGB").save(f)`]);
  console.log("ikon og oppstartsbilde er laget");
})();
