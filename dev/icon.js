const { chromium } = require("/opt/node-tools/node_modules/playwright");
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
  await p.setContent(`<body style="margin:0;background:#1f6b45"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512"><rect width="64" height="64" fill="#1f6b45"/><circle cx="32" cy="32" r="22" fill="none" stroke="#e0ae35" stroke-width="1.6"/><ellipse cx="30" cy="46" rx="11" ry="3" fill="#e0ae35"/><path d="M28 46V18" stroke="#fbf3dc" stroke-width="3.4" stroke-linecap="round"/><path d="M28 18l14 6-14 6z" fill="#cf4630"/></svg></body>`);
  await p.screenshot({ path: __dirname + "/../icon.png" }); await b.close();
})();
