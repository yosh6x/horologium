const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const svg = (bgPad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" ${bgPad ? '' : 'rx="112"'} fill="#2A4699"/><g transform="translate(256 256) scale(${bgPad ? 0.62 : 0.8}) translate(-256 -256)" fill="none" stroke="#F2F3F1" stroke-linecap="round"><circle cx="256" cy="256" r="170" stroke-width="26"/><path d="M256 140V256l78 50" stroke-width="28"/><circle cx="256" cy="256" r="20" fill="#F2F3F1" stroke="none"/>${[0,30,60,90,120,150,180,210,240,270,300,330].map(a=>`<line x1="256" y1="${a%90?108:100}" x2="256" y2="${a%90?122:130}" stroke-width="${a%90?8:14}" transform="rotate(${a} 256 256)"/>`).join('')}</g></svg>`;
  for (const [name, size, pad] of [['icon-192.png',192,false],['icon-512.png',512,false],['icon-maskable-512.png',512,true],['apple-touch-icon.png',180,true]]) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0">${svg(pad).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: __dirname + '/../' + name, omitBackground: !pad });
  }
  await b.close();
})();
