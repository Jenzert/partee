const fs = require("fs"), p = f => __dirname + "/" + f;
fs.mkdirSync(p("dist"), { recursive: true });
const css = fs.readFileSync(p("src/base.css"), "utf8") + "\n" + fs.readFileSync(p("src/extra.css"), "utf8") + "\n" + fs.readFileSync(p("src/club.css"), "utf8");
const js = ["0-track", "1-core", "2-store", "3-views", "4-game", "5-board", "6-story"].map(f => fs.readFileSync(p(`src/${f}.js`), "utf8")).join("\n");
const fonts = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Rokkitt:ital,wght@0,400..900;1,400..900&family=Figtree:wght@500;600;700;800&display=swap">`;
const body = `<header class="appbar" id="bar"></header>
<main id="app"></main>
<nav class="tabs" id="tabs" hidden></nav>
<div class="ctabar" id="ctabar" hidden></div>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<canvas id="confetti" hidden></canvas>`;
// On the site the font stylesheet must not hold up the first paint on a slow connection: load it async, text swaps in when ready.
const fontUrl = fonts.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1].replace(/&amp;/g, "&");
const siteFonts = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontUrl}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${fontUrl}"></noscript>`;
fs.writeFileSync(p("dist/partee.html"), `<title>Partee</title>
<link rel="artifact-thumbnail" href="thumb.png">
<meta name="claude:viewport-fit-sides" content="cover">
${fonts}
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js" defer></script>
<style>
${css}</style>
${body}
<script>
${js}
</script>
`);
const icon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#1f6b45" stroke="#16291f" stroke-width="3"/><circle cx="32" cy="32" r="24" fill="none" stroke="#e0ae35" stroke-width="2"/><path d="M27 50V14" stroke="#fbf3dc" stroke-width="4" stroke-linecap="round"/><path d="M27 14l17 7-17 7z" fill="#cf4630"/><ellipse cx="29" cy="50" rx="11" ry="3" fill="#e0ae35"/></svg>')}`;
fs.writeFileSync(p("index.html"), `<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f2e8d0">
<meta name="color-scheme" content="only light">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Partee">
<meta name="apple-itunes-app" content="app-id=6849183759">
<script>/* v631: Safari's app banner hands a round or route link to the app (its «Åpne» button) */(function(){try{if(/^#(rute|g)-[a-z0-9]{4,12}$/i.test(location.hash))document.querySelector('meta[name="apple-itunes-app"]').content+=", app-argument="+location.href}catch(e){}})()</script>
<title>Partee · pubgolf med gjengen</title>
<meta name="description" content="Pubgolf med gjengen. Hvert lag fører slurkene på sin egen mobil, tavla er live.">
<meta property="og:title" content="Partee · pubgolf med gjengen">
<meta property="og:description" content="Du er invitert til pubgolf. Trykk for å bli med, lagene fører på hver sin mobil og tavla er live.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://jenzert.github.io/partee/">
<meta property="og:image" content="https://jenzert.github.io/partee/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Partee: pubgolf med gjengen">
<meta property="og:locale" content="nb_NO">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${icon}">
<link rel="apple-touch-icon" href="icon.png">
<link rel="manifest" href="manifest.webmanifest">
${siteFonts}
<script src="qrcode.js" defer></script>
<script src="config.js"></script>
<style>
${css}</style>
</head>
<body>
${body}
<script>
${js}
</script>
<script>if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>
</body>
</html>
`);
fs.copyFileSync(p("vendor/qrcode.js"), p("qrcode.js"));
console.log("built", fs.statSync(p("dist/partee.html")).size, fs.statSync(p("index.html")).size);
const frag = fs.readFileSync(p("dist/partee.html"), "utf8");
fs.writeFileSync(p("dist/test.html"), '<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><script src="/stub.js"></script></head><body>' + frag + "</body></html>");
fs.copyFileSync(p("og.png"), p("dist/thumb.png")); // artifact thumbnail
fs.copyFileSync(p("dev/stub.js"), p("dist/stub.js")); fs.copyFileSync(p("vendor/qrcode.js"), p("dist/qrcode.js"));
