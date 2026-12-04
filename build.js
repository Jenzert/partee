const fs = require("fs"), p = f => __dirname + "/" + f;
fs.mkdirSync(p("dist"), { recursive: true });
const css = fs.readFileSync(p("src/base.css"), "utf8") + "\n" + fs.readFileSync(p("src/extra.css"), "utf8") + "\n" + fs.readFileSync(p("src/club.css"), "utf8");
const js = ["1-core", "2-store", "3-views", "4-game", "5-board"].map(f => fs.readFileSync(p(`src/${f}.js`), "utf8")).join("\n");
const fonts = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,400..900,0..100,0..1;1,9..144,400..900,0..100,0..1&family=Figtree:wght@500;600;700;800&display=swap">`;
const body = `<header class="appbar" id="bar"></header>
<main id="app"></main>
<nav class="tabs" id="tabs" hidden></nav>
<div class="ctabar" id="ctabar" hidden></div>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<canvas id="confetti" hidden></canvas>`;
fs.writeFileSync(p("dist/partee.html"), `<title>Partee</title>
<meta name="claude:viewport-fit-sides" content="cover">
${fonts}
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>
<style>
${css}</style>
${body}
<script>
${js}
</script>
`);
const icon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="16" fill="#ffc53d" stroke="#22183b" stroke-width="4"/><path d="M24 52V12" stroke="#22183b" stroke-width="5" stroke-linecap="round"/><path d="M24 12l22 8-22 8z" fill="#ff6a55" stroke="#22183b" stroke-width="3" stroke-linejoin="round"/><ellipse cx="26" cy="52" rx="14" ry="4" fill="#22c06a"/></svg>')}`;
fs.writeFileSync(p("index.html"), `<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fff6e6">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Partee">
<title>Partee · pubgolf med gjengen</title>
<meta name="description" content="Pubgolf med gjengen. Hvert lag fører slurkene på sin egen mobil, tavla er live.">
<meta property="og:title" content="Partee · pubgolf med gjengen">
<meta property="og:description" content="Bli med i runden. Hvert lag fører på sin egen mobil, tavla er live.">
<link rel="icon" href="${icon}">
<link rel="apple-touch-icon" href="icon.png">
<link rel="manifest" href="manifest.webmanifest">
${fonts}
<script src="qrcode.js"></script>
<script src="config.js"></script>
<style>
${css}</style>
</head>
<body>
${body}
<script>
${js}
</script>
</body>
</html>
`);
fs.copyFileSync(p("vendor/qrcode.js"), p("qrcode.js"));
console.log("built", fs.statSync(p("dist/partee.html")).size, fs.statSync(p("index.html")).size);
const frag = fs.readFileSync(p("dist/partee.html"), "utf8");
fs.writeFileSync(p("dist/test.html"), '<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><script src="/stub.js"></script></head><body>' + frag + "</body></html>");
fs.copyFileSync(p("dev/stub.js"), p("dist/stub.js")); fs.copyFileSync(p("vendor/qrcode.js"), p("dist/qrcode.js"));
