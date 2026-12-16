// Play feature graphics (1024x500). Run: node tools/icon/feature.js game/index.html docs/icon-512.png docs/play-store
const {chromium}=require('playwright');const fs=require('fs');
const [game,icon,out]=process.argv.slice(2);
const ff=fs.readFileSync(game,'utf8').match(/@font-face\{[^}]*\}/g).join('\n');
const ic='data:image/png;base64,'+fs.readFileSync(icon).toString('base64');
const T={tr:['Pazarlık et · inşa et · sat ya da kirala'],en:['Negotiate · build · sell or rent']};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1024,height:500}});
for(const l of ['tr','en']){await p.setContent(`<style>${ff}
body{margin:0;width:1024px;height:500px;overflow:hidden;font-family:Rubik;background:linear-gradient(#ffb27a,#ffe0bd);position:relative;color:#2a1f2d}
.g{position:absolute;left:0;right:0;bottom:0;height:70px;background:#ff6b35;border-top:12px solid #2a1f2d}
.g:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(-45deg,transparent 0 26px,#ffd2a6 26px 46px);opacity:.55}
img{position:absolute;left:86px;top:84px;width:270px;border-radius:60px;box-shadow:0 14px 0 #b8431a}
h1{position:absolute;left:410px;top:70px;margin:0;font-weight:800;font-size:96px;line-height:.95;letter-spacing:-1px}
p{position:absolute;left:414px;top:300px;margin:0;font-weight:500;font-size:30px;color:#7a5648}
.sun{position:absolute;right:60px;top:40px;width:150px;height:150px;border-radius:50%;background:#fff3e2;opacity:.7}
</style><div class=sun></div><img src="${ic}"><h1>Concrete<br>Empire</h1><p>${T[l][0]}</p><div class=g></div>`);
await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`${out}/feature-graphic-${l}.png`});}
await b.close();})();
