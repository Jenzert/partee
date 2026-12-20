// Lager app-ikonet (1024 px, uten gjennomsiktighet), icon.png (512 px) og oppstartsbildet (2732 px) fra app/ikon-1024.png.
// Selve tegningen lages med node dev/ikon.js.
const { execFileSync } = require("child_process");
const R = __dirname + "/..", A = __dirname + "/ios/App/App/Assets.xcassets";
execFileSync("python3", ["-c", `
from PIL import Image, ImageDraw
src = Image.open("${__dirname}/ikon-1024.png").convert("RGB")
src.save("${A}/AppIcon.appiconset/AppIcon-512@2x.png")  # Apple avviser ikoner med alfakanal
small = src.resize((512, 512), Image.LANCZOS)
for f in ["${R}/icon.png", "${__dirname}/www/icon.png", "${__dirname}/ios/App/App/public/icon.png"]: small.save(f)
splash = Image.new("RGB", (2732, 2732), "#f2e8d0")
ic = src.resize((520, 520), Image.LANCZOS); m = Image.new("L", (520, 520), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 519, 519), radius=116, fill=255)
splash.paste(ic, ((2732 - 520) // 2, (2732 - 520) // 2), m)
for f in ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]: splash.save("${A}/Splash.imageset/" + f)
`]);
console.log("ikon og oppstartsbilde er laget");
