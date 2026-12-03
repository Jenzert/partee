const { chromium } = require("/opt/node-tools/node_modules/playwright");
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
  await p.setContent(`<body style="margin:0;background:#ffc53d"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512"><rect width="64" height="64" fill="#ffc53d"/><ellipse cx="30" cy="50" rx="17" ry="5" fill="#22c06a" stroke="#22183b" stroke-width="2.5"/><path d="M27 50V13" stroke="#22183b" stroke-width="4.5" stroke-linecap="round"/><path d="M27 13l20 7.5-20 7.5z" fill="#ff6a55" stroke="#22183b" stroke-width="2.6" stroke-linejoin="round"/></svg></body>`);
  await p.screenshot({ path: __dirname + "/../icon.png" }); await b.close();
})();
