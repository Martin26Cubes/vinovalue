// Renders assets/icon.svg to PNG app icons. Usage: node tests/make-icons.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const svg = fs.readFileSync(path.join(__dirname, '..', 'assets', 'icon.svg'), 'utf8');
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  for (const s of [180, 512]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<style>html,body{margin:0}</style>${svg.replace('<svg ', `<svg width="${s}" height="${s}" `).replace('rx="14"', 'rx="0"')}`);
    await p.screenshot({ path: path.join(__dirname, '..', 'assets', `icon-${s}.png`) });
  }
  await b.close();
})();
