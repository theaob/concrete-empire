// Play store phone screenshots (400x800 at x2.7 = 1080x2160) from the bot saves of gen-saves.mjs.
// Usage: node tools/store-shots/shoot.mjs docs/play-store/screenshots [1,2,...]
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const url = new URL('../../game/index.html', import.meta.url).href;
const saves = JSON.parse(readFileSync(new URL('saves.json', import.meta.url), 'utf8'));
const out = process.argv[2], only = process.argv[3];
const SHOTS = [
  { n: 1, save: '1800', theme: 'light', js: `clearInterval(window.__kkTimer); const R=window.render; window.render=()=>{}; const adv=(c,m)=>{for(let i=0;i<m&&!c();i++) step();}; adv(()=>{const p=S.projects.find(p=>p.status==='build'); return p&&p.prog/p.months>0.62},3000); window.render=R; render(); setTab('game')` },
  { n: 2, save: '1800', theme: 'light', js: `clearInterval(window.__kkTimer); const R=window.render; window.render=()=>{}; const adv=(c,m)=>{for(let i=0;i<m&&!c();i++) step();}; S.auto=false; adv(()=>!busy()&&S.listings.length,3000); window.render=R; render(); openNeg(S.listings[0].id)` },
  { n: 3, save: '14400', theme: 'light', js: `setTab('up'); render()` },
  { n: 4, save: '14400', theme: 'light', js: `clearInterval(window.__kkTimer); const R=window.render; window.render=()=>{}; const adv=(c,m)=>{for(let i=0;i<m&&!c();i++) step();}; S.auto=false; adv(()=>!busy()&&S.tenders.length,3000); window.render=R; render(); setTab('ten'); render(); openTender(S.tenders[0].id); document.querySelector('[data-a="tmodel"][data-c="hak"]')?.click()` },
  { n: 5, save: '43200', theme: 'dark', js: `setTab('game'); render(); document.getElementById('iWrap').scrollIntoView()` },
  { n: 6, save: '115200', theme: 'dark', js: `setTab('game'); render(); document.getElementById('mWrap').scrollIntoView()` },
  { n: 7, save: '115200', theme: 'dark', js: `setTab('game'); render(); document.getElementById('sWrap').scrollIntoView()` },
];
const browser = await chromium.launch();
for (const lang of ['tr', 'en']) {
  mkdirSync(`${out}/${lang}`, { recursive: true });
  for (const s of SHOTS) {
    if (only && !only.split(',').includes(String(s.n))) continue;
    const ctx = await browser.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2.7, locale: lang === 'tr' ? 'tr-TR' : 'en-US' });
    const ls = { ...saves[s.save] }; const st = JSON.parse(ls['kk-tycoon-v1']); st.seen = Date.now(); ls['kk-tycoon-v1'] = JSON.stringify(st);
    ls['kk-tycoon-lang-v1'] = lang; ls['kk-tycoon-set-v1'] = JSON.stringify({ theme: s.theme, anim: true, notif: true, notifAsked: true });
    await ctx.addInitScript(o => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); for (const k in o) localStorage.setItem(k, o[k]); } }, ls);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(url); await page.waitForTimeout(1500);
    try { await page.evaluate(s.js); } catch (e) { errs.push(String(e)); }
    await page.waitForTimeout(1200); await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/${lang}/${s.n}.png` });
    console.log(lang, s.n, errs.join(' ') || 'ok');
    await ctx.close();
  }
}
await browser.close();
