// Kopierer den ferdigbygde webappen inn i www/, som Capacitor pakker inn i iOS-appen.
// Kjør «node ../build.js» først, så index.html er fersk.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), www = path.join(__dirname, "www");
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
for (const f of ["index.html", "config.js", "qrcode.js", "icon.png", "manifest.webmanifest", "og.png", "personvern.html", "regler.mp4", "regler.jpg", "regler-liten.jpg"]) fs.copyFileSync(path.join(root, f), path.join(www, f));
fs.cpSync(path.join(root, "vendor"), path.join(www, "vendor"), { recursive: true });
console.log("www/ er klar");
