// Concrete Empire app icon generator. Run: node tools/icon/gen.js /tmp/icon-out
// Outputs icon-512.png (Play + website, full-bleed square), legacy mipmap-*/ic_launcher(_round).png
// and adaptive icon layers mipmap-*/ic_launcher_{foreground,background}.png; copy them into android/src/res and docs/.
const {chromium}=require('playwright');const fs=require('fs');
const BG='#ff6b35', HALO='#ff8a5c', INK='#2a1f2d', WALL='#fff8f0', SEAM='#f0d6bd', BLUE='#3d7fa6', LIT='#ffcf33';
const bg=`<rect x="-200" y="-200" width="912" height="912" fill="${BG}"/><circle cx="256" cy="286" r="214" fill="${HALO}"/>`;
// art in 512 space; cable and building/ground over-extend for adaptive bleed
const win=(x,y,c)=>`<rect x="${x}" y="${y}" width="36" height="34" rx="5" fill="${c}"/>`;
const fg=`
<line x1="256" y1="-200" x2="256" y2="112" stroke="${INK}" stroke-width="12"/>
<rect x="222" y="94" width="68" height="40" rx="10" fill="${INK}"/>
<circle cx="256" cy="114" r="7" fill="${HALO}"/>
<path d="M256 134 v26 a23 23 0 1 1 -23 23" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
<path d="M250 200 L172 238 M262 200 L340 238" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
<rect x="146" y="232" width="220" height="58" rx="9" fill="${WALL}"/>
<rect x="146" y="278" width="220" height="12" rx="4" fill="${SEAM}"/>
${win(166,244,BLUE)}${win(238,244,BLUE)}${win(310,244,BLUE)}
<path d="M200 300 l-10 10 M312 300 l10 10" stroke="${WALL}" stroke-width="5" stroke-linecap="round" opacity=".7"/>
<rect x="146" y="324" width="220" height="400" fill="${WALL}"/>
<rect x="134" y="316" width="244" height="16" rx="5" fill="${INK}"/>
${win(166,346,LIT)}${win(238,346,BLUE)}${win(310,346,LIT)}
<rect x="134" y="392" width="244" height="9" fill="${SEAM}"/>
${win(166,414,BLUE)}${win(238,414,LIT)}${win(310,414,BLUE)}
<rect x="134" y="460" width="244" height="9" fill="${SEAM}"/>
<rect x="-200" y="478" width="912" height="400" fill="${INK}"/>
`;
const svg=(inner,tr='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${tr?`<g transform="${tr}">${inner}</g>`:inner}</svg>`;
// adaptive: 108dp canvas mapped to 512; key art (y 94..478, x 134..378) must fit ~66dp safe zone (313px)
const S=0.64, tr=`translate(256 256) scale(${S}) translate(-256 -286)`;
const files={
  full: svg(bg+fg),                 // Play 512 + website: full bleed square
  fgA:  svg(fg,tr),                 // adaptive foreground (transparent)
  bgA:  svg(bg,tr),                 // adaptive background
  flat: svg(bg+fg),              // preview of adaptive composite
};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:512,height:512}});
const shot=async(s,path,size,round)=>{await p.setViewportSize({width:size,height:size});
 await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;overflow:hidden;${round?`border-radius:${round}`:''}">${s.replace('width="512" height="512"',`width="${size}" height="${size}"`)}</div></body></html>`);
 await p.screenshot({path,omitBackground:true});};
const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
await shot(files.full,out+'/icon-512.png',512);
const D={mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4};
for(const [d,m] of Object.entries(D)){fs.mkdirSync(`${out}/mipmap-${d}`,{recursive:true});
 await shot(files.flat,`${out}/mipmap-${d}/ic_launcher.png`,48*m,'18%');
 await shot(files.flat,`${out}/mipmap-${d}/ic_launcher_round.png`,48*m,'50%');
 await shot(files.fgA,`${out}/mipmap-${d}/ic_launcher_foreground.png`,108*m);
 await shot(files.bgA,`${out}/mipmap-${d}/ic_launcher_background.png`,108*m);}
fs.writeFileSync(out+'/icon.svg',files.full);
// preview sheet
const u=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
const fgu=u(out+'/mipmap-xxxhdpi/ic_launcher_foreground.png'),bgu=u(out+'/mipmap-xxxhdpi/ic_launcher_background.png');
const ad=(sz,r)=>`<div style="width:${sz}px;height:${sz}px;border-radius:${r};overflow:hidden;position:relative"><img src="${bgu}" style="position:absolute;width:150%;left:-25%;top:-25%"><img src="${fgu}" style="position:absolute;width:150%;left:-25%;top:-25%"></div>`;
await p.setViewportSize({width:1300,height:640});
await p.setContent(`<body style="margin:0;background:#ece6df;font:600 22px system-ui;padding:36px">
<div style="display:flex;gap:40px;align-items:flex-start"><div style="text-align:center"><img src="${u(out+'/icon-512.png')}" width=380 style="border-radius:22%"><div>Play / site</div></div>
<div><div style="display:flex;gap:28px;align-items:center">${ad(180,'50%')}${ad(180,'24%')}${ad(180,'50% 50% 50% 12%')}</div><div style="margin:10px 0 30px">Android maskeleri</div>
<div style="display:flex;gap:24px;align-items:center;background:#2b3442;padding:20px;border-radius:16px">${ad(96,'50%')}${ad(64,'50%')}${ad(48,'50%')}${ad(96,'24%')}${ad(48,'24%')}<img src="${u(out+'/mipmap-mdpi/ic_launcher.png')}"></div><div style="margin-top:10px">Ana ekran boyları</div></div></div></body>`);
await p.screenshot({path:out+'/sheet.png'});await b.close();})();
