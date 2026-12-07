// Maakt de app-iconen (Android en iOS) uit huisstijl/logo/icoon.svg. Gebruik: node scripts/iconen.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const svg = fs.readFileSync(process.env.ICOON || '../../doorsturen-op-niveau/huisstijl/logo/icoon.svg', 'utf8');
const NAVY = '#0C1D48';
// vol = icoon vult het hele vlak (voor iOS en het klassieke Android-icoon); schaal = deel van het vlak
const html = (px, schaal, achter) => `<html><body style="margin:0;background:${achter}"><div style="width:${px}px;height:${px}px;display:grid;place-items:center">
  <div style="width:${px * schaal}px;height:${px * schaal}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></div></body></html>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  async function maak(uit, px, schaal, achter) {
    await p.setViewportSize({ width: px, height: px }); await p.setContent(html(px, schaal, achter));
    fs.mkdirSync(path.dirname(uit), { recursive: true });
    await p.screenshot({ path: uit, omitBackground: achter === 'transparent', clip: { x: 0, y: 0, width: px, height: px } });
  }
  await maak('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024, 1.0, NAVY);
  const d = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [k, px] of Object.entries(d)) {
    const r = `android/app/src/main/res/mipmap-${k}/`;
    await maak(r + 'ic_launcher.png', px, 1.0, NAVY);
    await maak(r + 'ic_launcher_round.png', px, 1.0, NAVY);
    await maak(r + 'ic_launcher_foreground.png', Math.round(px * 2.25), 0.62, 'transparent');
  }
  await maak('../winkel-app/store/icoon-512.png', 512, 1.0, NAVY);
  await b.close(); console.log('iconen klaar');
})();
