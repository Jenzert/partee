const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", process.argv[3] || "");
http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, d) => { if (e) { res.statusCode = 404; return res.end(); } res.setHeader("Content-Type", { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".jpg": "image/jpeg" }[path.extname(f)] || "application/octet-stream"); res.end(d); });
}).listen(+process.argv[2] || 8080, () => console.log("static up"));
