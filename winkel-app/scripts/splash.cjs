const {chromium}=require('playwright');const fs=require('fs');
const L='/mnt/project-files/huisstijl/';
const pijl='data:image/svg+xml;base64,'+fs.readFileSync(L+'logo/icoon.svg').toString('base64');
const font='data:font/woff2;base64,'+fs.readFileSync(L+'fonts/montserrat-latin.woff2').toString('base64');const lex='data:font/woff2;base64,'+fs.readFileSync(L+'fonts/lexend-latin.woff2').toString('base64');
const R='/home/user/opniveau/winkel-app/';
const doelen=[...require('child_process').execSync(`find ${R}android/app/src/main/res -name splash.png`).toString().trim().split('\n'),
 ...['splash-2732x2732.png','splash-2732x2732-1.png','splash-2732x2732-2.png'].map(f=>R+'ios/App/App/Assets.xcassets/Splash.imageset/'+f)];
(async()=>{const b=await chromium.launch();
for(const f of doelen){const {w,h}=JSON.parse(require('child_process').execSync(`python3 -c "from PIL import Image;i=Image.open('${f}');print('{\\"w\\":%d,\\"h\\":%d}'%i.size)"`).toString());
 const u=(w===h?3:Math.min(w,h)/390);
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.setContent(`<style>@font-face{font-family:M;src:url(${font})}@font-face{font-family:X;src:url(${lex})}html,body{margin:0;height:100%}body{background:#0C1D48;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:${6*u}px}
 img{width:${112*u}px;background:#fff;border-radius:${26*u}px;padding:${10*u}px;box-shadow:0 ${10*u}px ${30*u}px rgba(0,0,0,.3)}b{color:#fff;font:800 ${35*u}px/1.1 M;margin-top:${10*u}px}small{font:${16*u}px X;color:#C9D2EA}</style><img src="${pijl}"><b>Op Niveau</b><small>Oefenen op je eigen niveau</small>`);
 await p.waitForTimeout(200); await p.screenshot({path:f}); await p.close(); console.log(f.split('res/')[1]||f.split('/').pop(),w,h);}
await b.close()})();
