// Smoke test: the game loads in Turkish and English without page errors, and talks to the Play Games, AdMob and reminder bridges.
// In English it also lists visible text that still contains Turkish letters (warning only; names are allowed).
// Usage: node tests/smoke.mjs [path/to/index.html]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const file = resolve(process.argv[2] || 'game/index.html');
const url = pathToFileURL(file).href;
const browser = await chromium.launch();
let failed = false;

for (const lang of ['tr', 'en']) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: lang === 'tr' ? 'tr-TR' : 'en-US' });
  await ctx.addInitScript(l => { try { localStorage.setItem('kk-tycoon-lang-v1', l); } catch (e) {} }, lang);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({ title: document.title, text: document.body.innerText.length, lang: typeof LANG !== 'undefined' ? LANG : null }));
  console.log(`[${lang}] title="${info.title}" LANG=${info.lang} visible chars=${info.text}`);
  if (info.lang !== lang) { console.error(`[${lang}] LANG is ${info.lang}`); failed = true; }
  if (info.text < 50) { console.error(`[${lang}] page looks empty`); failed = true; }
  if (errors.length) { console.error(`[${lang}] page errors:\n  ` + errors.join('\n  ')); failed = true; }
  if (lang === 'en') {
    const tr = await page.evaluate(() => {
      const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) {
        const el = n.parentElement, t = n.textContent.trim();
        if (!t || !el || !el.offsetParent || !/[çğıöşüÇĞİÖŞÜ]/.test(t)) continue;
        out.add(t.slice(0, 80));
      }
      return [...out];
    });
    if (tr.length) console.warn(`[en] visible text with Turkish letters (check, names are fine):\n  ` + tr.join('\n  '));
  }
  await ctx.close();
}
// Phone layout: the four views sit in a bar fixed to the bottom with thumb-sized buttons, and nothing scrolls sideways.
// The tenders get their own tab, and signing one jumps back to the site.
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForTimeout(500);
  const nav = await page.evaluate(() => {
    const r = [...document.querySelectorAll('.tab')].map(t => t.getBoundingClientRect());
    return { bottom: Math.round(document.querySelector('.tabs').getBoundingClientRect().bottom), minH: Math.round(Math.min(...r.map(x => x.height))), minW: Math.round(Math.min(...r.map(x => x.width))),
      vh: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  await page.click('#tab-up');
  const switched = await page.evaluate(() => !document.getElementById('upView').hidden && document.getElementById('gameView').hidden);
  const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 40).map(b => b.textContent.trim().slice(0, 30)));
  const ten = await page.evaluate(() => {
    setTab('ten'); const shown = !document.getElementById('tenView').hidden && !!document.querySelector('#tenView #tenders');
    S.lv = TENDER_LV; S.tenders = []; refillTenders(); render();
    const badge = document.getElementById('tenBadge'); setTab('game'); render(); const counted = !badge.hidden && +badge.textContent === S.tenders.length;
    setTab('ten'); const t = S.tenders[0]; openTender(t.id); document.querySelector('[data-a="tmodel"][data-c="hak"]').click();
    clearInterval(window.__kkTimer); S.cash = 1e6; t.deal = { rate: t.maxHak }; renderTender(); document.querySelector('[data-a="tsign"]').click(); return { shown, counted, back: TAB === 'game' && !document.getElementById('gameView').hidden, n: document.querySelectorAll('.tab').length };
  }).catch(e => ({ err: String(e) }));
  // every upgrade category fits a 360 px phone without pushing the page sideways
  const catWide = await page.evaluate(() => { setTab('up'); const w = []; for (const c of [...document.querySelectorAll('[data-a="upcat"]')].map(b => b.dataset.c)) { UPCAT = c; render(); const o = document.documentElement.scrollWidth - innerWidth; if (o > 0) w.push(c + '+' + o); } UPCAT = null; setTab('game'); render(); return w; });
  const news = await page.evaluate(() => { toast('deneme'); const t = document.getElementById('toast'); return { gone: !document.querySelector('.ticker,#tk'), toast: !!t && t.classList.contains('on') && t.textContent === 'deneme' }; });
  // settings: no tab of its own, the gear button in the top bar opens it and ✕ goes back; institute + brand live in the Upgrades tab
  const setb = await page.evaluate(() => { setTab('up'); document.getElementById('setBtn').click(); const open = TAB === 'set' && !document.getElementById('setView').hidden && document.getElementById('upView').hidden;
    document.querySelector('[data-a="setx"]').click(); const back = TAB === 'up' && !document.getElementById('upView').hidden;
    const moved = !!document.querySelector('#upView #iWrap') && !!document.querySelector('#upView #brand') && !document.querySelector('#gameView #iWrap') && !document.querySelector('#setView #brand') && !document.getElementById('tab-set');
    setTab('game'); return { open, back, moved }; }).catch(e => ({ err: String(e) }));
  const ok = setb.open && setb.back && setb.moved && news.gone && news.toast && nav.bottom === nav.vh && nav.minH >= 48 && nav.minW >= 48 && nav.overflow <= 0 && !catWide.length && switched && !small.length && ten.n === 4 && ten.shown && ten.counted && ten.back;
  console.log(`[phone] nav bottom=${nav.bottom}/${nav.vh}, ${ten.n} tabs ${nav.minW}x${nav.minH}, sideways overflow=${nav.overflow}, upgrade tabs too wide: ${catWide.join(' ') || 'none'}, small buttons: ${small.join(' | ') || 'none'}, tender tab=${ten.shown}, badge=${ten.counted}, signing goes to site=${ten.back}, news ticker gone=${news.gone}, toast bubble=${news.toast}, gear opens settings=${setb.open}, closes back=${setb.back}, institute+brand in upgrades=${setb.moved}${setb.err ? ' ' + setb.err : ''}${ten.err ? ' ' + ten.err : ''}`);
  if (!ok) { console.error('[phone] bottom navigation / touch target check failed'); failed = true; }
  await ctx.close();
}
// Play Games bridge: with a fake window.AndroidGames the Settings row shows, sign-in reaches the bridge,
// and once signed in already-earned achievements and scores are sent.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => {
    localStorage.setItem('kk-tycoon-lang-v1', 'en');
    window.__calls = [];
    window.AndroidGames = {
      available: () => true,
      signIn: () => { window.__calls.push(['signIn']); setTimeout(() => window.__pgsState(true, 'Tester'), 50); },
      unlock: k => { window.__calls.push(['unlock', k]); return true; },
      submitScore: (k, v) => { window.__calls.push(['score', k, v]); return true; },
      showAchievements: () => window.__calls.push(['showAchievements']),
      showLeaderboards: () => window.__calls.push(['showLeaderboards']),
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  await page.evaluate(() => { S.lv = 6; S.rep = 2; setTab('set'); });
  const shown = await page.evaluate(() => !document.getElementById('pgsSec').hidden);
  await page.click('[data-a="pgsin"]');
  await page.waitForTimeout(300);
  await page.click('[data-a="pgsach"]');
  const calls = await page.evaluate(() => window.__calls);
  const has = (...c) => calls.some(x => c.every((v, i) => x[i] === v));
  const ok = shown && has('signIn') && has('unlock', 'first_handover') && has('unlock', 'level_5') && !has('unlock', 'level_10')
    && has('score', 'firm_level', 6) && has('showAchievements') && !errors.length;
  console.log(`[pgs] settings row ${shown ? 'shown' : 'MISSING'}, bridge calls: ${calls.map(c => c.join(':')).join(', ')}`);
  if (!ok) { console.error('[pgs] Play Games bridge check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Estate manager and time away: an untouched plot is signed after AUTO_SECS without a losing deal, switching the
// manager off stops that, and time away is capped by the Night watchman
// upgrade (1 hour at first), and within that cap the firm hands over buildings and reports them.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer);
    const row = !!document.querySelector('#listings .auto [data-a="auto"]');
    S.auto = false; for (let i = 0; i < AUTO_SECS + 5; i++) tick();
    const offIdle = activeBuilds() === 0;
    S.auto = true; let guard = 0; while (!activeBuilds() && guard++ < 600) tick();
    const p = S.projects.find(x => x.status === 'build');
    const signed = !!p, sound = !!p && p.dev * priceOf(p) >= p.total;
    const cap0 = offCap(); S.up.watch = 2; const cap2 = offCap();
    S.seen = Date.now() - 5 * 3600 * 1000; accrueAway();
    return { caps: cap0 === 3600 && cap2 === 3 * 3600 && S.away && S.away.secs === 3 * 3600 && S.away.capH === 3, row, offIdle, signed, sound, done: S.away ? S.away.done : -1, amt: S.away ? S.away.amt : 0, banner: !!document.querySelector('#away .away') || (render(), !!document.querySelector('#away .away')) };
  });
  const ok = r.caps && r.row && r.offIdle && r.signed && r.sound && r.done >= 1 && r.amt > 0 && r.banner && !errors.length;
  console.log(`[auto] toggle ${r.row ? 'shown' : 'MISSING'}, off=${r.offIdle ? 'idle' : 'SIGNED'}, on=${r.signed ? 'signed' : 'NOT SIGNED'}, profitable=${r.sound}, away cap 1h -> 3h at watchman lv 2: ${r.caps ? 'ok' : 'WRONG'}, 5h away: ${r.done} handed over, banner ${r.banner ? 'shown' : 'MISSING'}`);
  if (!ok) { console.error('[auto] estate manager / time away check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Haggling: every generated plot has a profitable deal at the owner's bottom line, a losing ask needs a second tap,
// an offer above the ask is capped at the ask, a handshake survives closing the sheet, and it can be called off.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    S.auto = false;
    let bad = 0;
    for (const rep of [0, 1, 3, 6]) for (const lv of [1, 3, 8]) { S.rep = rep; S.lv = lv;
      for (let i = 0; i < 100; i++) { S.listings = []; const l = genListing(); if (Math.max(1, resF(l)) > beF(l)) bad++; } }
    S.rep = 0; S.lv = 1; S.listings = []; refill();
    const l = S.listings[0], U = unitsOf(l); l.ask = 90; openNeg(l.id);
    N.o = 0; updatePreview(); const profOk = $('#oRes').className === 'verdict';
    N.o = U; updatePreview(); const lossShown = $('#oRes').classList.contains('neg') && /Zarar|Loss/.test($('#oRes').textContent);
    const zone = !!document.querySelector('#neg #oSl .t.ask') && profOk && lossShown;
    agreeAsk(); const needsSecondTap = N.sure === true && !N.deal;
    l.ask = beF(l) / U * 100; N.sure = false; N.o = U; makeOffer();
    const capped = !!N.deal && N.deal.o === askF(l);
    closeNeg(); openNeg(l.id); const kept = !!N.deal && N.deal.o === askF(l);
    const pat = l.pat; undoDeal(); const undone = !N.deal && !l.deal && l.pat === pat - 1;
    closeNeg(); skipPlot(l.id); const skipped = S.listings.length === 1 && S.listings[0].id !== l.id;
    S.up.scout = 2; let scout = true;
    for (let i = 0; i < 40; i++) { S.listings = []; refill(); const m = S.listings[0]; openNeg(m.id); N.o = 0; N.c = 0;
      const btn = document.querySelector('#neg [data-c="scout"]'); if (!btn) { scout = false; break; }
      btn.click(); if (N.o !== scoutF(m)) { scout = false; break; }
      if (N.o < askF(m)) { makeOffer(); if (!N.deal) { scout = false; break; } } closeNeg(); }
    S.up.scout = 0;
    return { bad, zone, needsSecondTap, capped, kept, undone, skipped, scout };
  });
  const ok = r.bad === 0 && r.zone && r.needsSecondTap && r.capped && r.kept && r.undone && r.skipped && r.scout && !errors.length;
  console.log(`[haggle] unwinnable plots=${r.bad}/1200, range bar=${r.zone}, loss needs 2nd tap=${r.needsSecondTap}, over-ask capped=${r.capped}, handshake kept=${r.kept}, called off=${r.undone}, skipped=${r.skipped}, match scout accepted=${r.scout}`);
  if (!ok) { console.error('[haggle] negotiation check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// AdMob bridge: with a fake window.AndroidAds a watched ad resolves true, an unavailable ad resolves false with
// reason 'noad', and the Settings privacy row (GDPR) shows and reaches the bridge.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => {
    localStorage.setItem('kk-tycoon-lang-v1', 'en');
    window.__ads = []; window.__adNext = [true, ''];
    window.AndroidAds = {
      showRewarded: (p, id) => { window.__ads.push(['show', p]); const [ok, why] = window.__adNext; setTimeout(() => window.__adResult(id, ok, why), 50); },
      privacyOptionsRequired: () => true,
      showPrivacyOptions: () => window.__ads.push(['privacy']),
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const watched = await page.evaluate(() => Ads.showRewarded('grant'));
  const noad = await page.evaluate(async () => { window.__adNext = [false, 'noad']; const ok = await Ads.showRewarded('boost-rent'); return [ok, Ads.why, Ads.failMsg('x')]; });
  await page.evaluate(() => setTab('set'));
  const shown = await page.evaluate(() => !document.getElementById('adsSec').hidden);
  if (shown) await page.click('[data-a="adprivacy"]');
  const calls = await page.evaluate(() => window.__ads);
  const ok = watched === true && noad[0] === false && noad[1] === 'noad' && noad[2] !== 'x' && shown
    && calls.some(c => c[0] === 'privacy') && calls.filter(c => c[0] === 'show').length === 2 && !errors.length;
  console.log(`[ads] watched=${watched}, unavailable=${JSON.stringify(noad)}, privacy row ${shown ? 'shown' : 'MISSING'}, calls: ${calls.map(c => c.join(':')).join(', ')}`);
  if (!ok) { console.error('[ads] AdMob bridge check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Reminder bridge: with a fake window.AndroidNotify the game asks for permission once (only after the first
// handover), plans an "away" reminder at the Night watchman cap plus a next-morning daily one, shows the Settings row,
// and an Off toggle clears the plan.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => {
    localStorage.setItem('kk-tycoon-lang-v1', 'en');
    window.__nt = { perm: 'ask', asks: 0, plans: [] };
    window.AndroidNotify = {
      permission: () => window.__nt.perm,
      requestPermission: () => { window.__nt.asks++; window.__nt.perm = 'granted'; setTimeout(() => window.__notifyState(), 10); },
      openSettings: () => {},
      setPlan: j => window.__nt.plans.push(JSON.parse(j)),
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const early = await page.evaluate(() => { Notify.sync(true); return window.__nt.asks; });
  const r = await page.evaluate(async () => {
    S.rep = 1; const fake = !S.projects.length; if (fake) S.projects.push({ id: 999 });   // the away reminder needs a building
    Notify.sync(true); await new Promise(res => setTimeout(res, 100));
    Notify.sync(true); if (fake) S.projects.pop();
    const plan = window.__nt.plans[window.__nt.plans.length - 1] || [];
    const away = plan.find(x => x.id === 'away'), daily = plan.find(x => x.id === 'daily');
    setTab('set');
    const shown = !document.getElementById('notifSec').hidden;
    document.querySelector('#setNotif [data-a="set"][data-c="off"]').click();
    const off = window.__nt.plans[window.__nt.plans.length - 1];
    return { asks: window.__nt.asks, away: away && away.after === offCap() && away.quiet, daily: daily && new Date(daily.at).getHours() === 10 && daily.at > Date.now(), shown, off: Array.isArray(off) && off.length === 0 };
  });
  const ok = early === 0 && r.asks === 1 && r.away && r.daily && r.shown && r.off && !errors.length;
  console.log(`[notify] asked before handover=${early}, after=${r.asks}, away plan=${r.away}, daily plan=${r.daily}, settings row ${r.shown ? 'shown' : 'MISSING'}, off clears=${r.off}`);
  if (!ok) { console.error('[notify] reminder bridge check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Handover drawing: once a building is handed over, sales and lettings leave the drawing alone (no per-unit colours).
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e12; S.auto = true;
    for (let i = 0; i < 3000 && !S.projects.length; i++) step();
    const p = S.projects[0]; if (!p) return null;
    Object.assign(p, { status: 'sell', prog: p.months, blocks: 3, fl: 8, upf: 4, sold: 0, rentN: 0 });
    p.U = p.fl * p.upf * p.blocks; p.o = Math.round(p.U * .4); p.dev = p.U - p.o;
    S.stageId = p.id; render();
    const pic = document.querySelector('#stage .pic'), w0 = pic.querySelector('rect.w');
    const svg0 = pic.innerHTML;
    p.sold = Math.floor(p.dev / 2); p.rentN = 3; render();
    return { same: pic.querySelector('rect.w') === w0 && pic.innerHTML === svg0, occ: pic.querySelectorAll('g.occ,rect.cur,circle.lamp').length,
      legend: !/Satıldı|Kirada/.test(document.querySelector('#stage .legend')?.textContent || '') };
  });
  const ok = r && r.same && r.occ === 0 && r.legend && !errors.length;
  console.log(`[handover] drawing untouched on sale=${r && r.same}, unit marks=${r && r.occ}, legend without sold/rented=${r && r.legend}`);
  if (!ok) { console.error('[handover] drawing update check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// The site drawing is patched in place each second: kept shapes keep their node (so the crane loop carries on and
// walls glide to their new height), new floors get new nodes, confetti only appears at handover, tenders glide too.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    clearInterval(window.__kkTimer); S.cash = 1e12; S.auto = true;
    for (let i = 0; i < 3000 && !S.projects.length; i++) step();
    S.auto = false; const p = S.projects[0]; if (!p) return null;
    Object.assign(p, { status: 'build', prog: p.months * .3, blocks: 1, fl: 6, upf: 3, sold: 0, rentN: 0, pend: null, stalled: false });
    p.U = 18; p.o = 6; p.dev = 12; S.stageId = p.id; render();
    const pic = document.querySelector('#stage .pic'), svg = pic.firstElementChild, crane = pic.querySelector('.crane'), brick = pic.querySelector('rect.brick');
    const bricks0 = pic.querySelectorAll('rect.brick').length, conf0 = pic.querySelectorAll('.conf').length;
    p.prog = p.months * .42; render();
    const kept = pic.firstElementChild === svg && pic.querySelector('.crane') === crane && pic.querySelector('rect.brick') === brick;
    const grew = pic.querySelectorAll('rect.brick').length > bricks0;
    const glide = /height/.test(getComputedStyle(brick).transitionProperty);
    const pump = (() => { p.prog = p.months * (.15 + .47 * (2.85 / 6)); render(); return !!pic.querySelector('.pump'); })();
    p.prog = p.months * .71; render(); const leaving = !!pic.querySelector('.crane.leave');
    Object.assign(p, { status: 'sell', prog: p.months }); render();
    const conf = pic.querySelectorAll('.conf').length, sameSvg = pic.firstElementChild === svg;
    await new Promise(r => requestAnimationFrame(r));
    const busy = pic.getAnimations({ subtree: true }).filter(a => a.playState === 'running' && /winIn|bunt/.test(a.animationName || '')).length;
    return { kept, grew, glide, pump, leaving, conf0, conf, sameSvg, busy };
  });
  const ok = r && r.kept && r.grew && r.glide && r.pump && r.leaving && r.conf0 === 0 && r.conf > 0 && r.sameSvg && r.busy === 0 && !errors.length;
  console.log(`[anim] nodes kept=${r && r.kept}, new floors added=${r && r.grew}, walls glide=${r && r.glide}, pump on pour=${r && r.pump}, crane lowered=${r && r.leaving}, confetti at handover=${r && r.conf}, window/pennant entrances=${r && r.busy}`);
  if (!ok) { console.error('[anim] site animation check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Big sites are drawn symbolically: at most 3 blocks of 10 floors whatever the real size, with the real counts as tags,
// and a sale after handover leaves the drawing alone.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e12; S.auto = true;
    for (let i = 0; i < 3000 && !S.projects.length; i++) step();
    const p = S.projects[0]; if (!p) return null;
    Object.assign(p, { status: 'build', prog: p.months * .5, blocks: 20, fl: 75, upf: 6, sold: 0, rentN: 0, pend: null });
    p.U = p.fl * p.upf * p.blocks; p.o = Math.round(p.U * .4); p.dev = p.U - p.o;
    S.stageId = p.id; render();
    const pic = document.querySelector('#stage .pic'), nodes = pic.querySelectorAll('*').length;
    const tags = document.querySelector('#stage .symtags')?.textContent || '';
    Object.assign(p, { status: 'sell', prog: p.months }); render();
    const w0 = pic.querySelector('rect.w'), doneNodes = pic.querySelectorAll('*').length;
    p.sold = Math.floor(p.dev / 2); render();
    return { nodes, doneNodes, tags, groups: pic.querySelectorAll('svg.multi > svg').length, same: pic.querySelector('rect.w') === w0, cur: pic.querySelectorAll('rect.cur').length };
  });
  const ok = r && r.nodes < 1500 && r.doneNodes < 1500 && /20/.test(r.tags) && /75/.test(r.tags) && r.groups === 3 && r.same && r.cur === 0 && !errors.length;
  console.log(`[symbolic] nodes build=${r && r.nodes} handed=${r && r.doneNodes}, tags="${r && r.tags}", blocks drawn=${r && r.groups}, windows kept=${r && r.same}`);
  if (!ok) { console.error('[symbolic] big-site drawing check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Government tenders + big housing projects: from TENDER_LV a free site offers both the next plot (a big project:
// sized and built at the level rate, sold at BIG_P) and the tender table. A well-haggled contract beats plain housing per
// m², the estate manager doesn't sign over the tender table, takes turns (a plot, then a tender at the opening offer),
// and a signed progress-pay contract is paid weekly and ends in profit. Daily tasks mix housing and tender ones.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e6; S.auto = true; S.market = 3; S.crew = { kalfa: 50, usta: 40, kalip: 30, pompa: 20 };
    for (let i = 0; i < 300 && busy(); i++) step();
    S.lv = TENDER_LV; S.tenders = []; refillTenders(); S.listings = []; S.cash = 1e9; refill(); render();
    const t = S.tenders[0], beats = tProfit(t, 'hak', t.maxHak) / t.m2Tot > 1.4 * housingM2();
    const l = S.listings[0], both = !!l && l.big === 1 && S.tenders.length > 0 && !!document.querySelector('#listings [data-a="tab"][data-c="ten"]')
      && /Sıradaki parsel/.test(document.getElementById('lTitle').textContent);
    const sized = Math.abs(unitsOf(l) * 100 / lvRate() - 90) <= 35 && estSale(l.d, 'std', 1) / estSale(l.d, 'std') === BIG_P;
    openTender(t.id); document.querySelector('[data-a="tmodel"][data-c="hak"]').click();
    for (let i = 0; i < AUTO_SECS + 5; i++) step();
    const held = !busy();
    // the manager: leave the table; first the plot, then (next free site) a tender at the opening offer
    closeNeg(); S.autoNext = 'h'; for (const x of S.listings) x.auto = 0;
    for (let i = 0; i < AUTO_SECS + 2 && !busy(); i++) step();
    const hp = S.projects.find(x => x.status === 'build'), plotFirst = !!hp && hp.big === 1 && hp.kind !== 'tender' && S.autoNext === 't';
    const bigRate = !!hp && Math.abs(siteM2(hp) - Math.min(m2ps(), Math.max(lvRate(), hp.m2Tot / 240))) < 1e-6;
    S.projects = S.projects.filter(x => x !== hp); S.stageId = null; S.autoT = 0; if (!S.tenders.length) refillTenders();
    const offs = S.tenders.map(x => x.offHak);
    for (let i = 0; i < AUTO_SECS + 2 && !busy(); i++) step();
    const ap = S.projects.find(x => x.kind === 'tender'), auto = plotFirst && !!ap && offs.some(o => Math.abs(ap.rate - o) < 1e-9) && S.autoNext === 'h';
    S.projects = S.projects.filter(x => x !== ap); S.stageId = null; S.auto = false;
    if (!S.tenders.includes(t)) S.tenders.unshift(t); t.model = null; t.deal = null; t.pat = t.patMax;
    newDay(dayKey());
    const daily = D.list.every(c => !CH[c.k].avail || CH[c.k].avail()) && CH.tsign.avail() && !CH.sign.avail;
    openTender(t.id); document.querySelector('[data-a="tmodel"][data-c="hak"]').click();
    t.deal = { rate: t.maxHak }; renderTender(); document.querySelector('[data-a="tsign"]').click();
    const p = S.projects.find(x => x.kind === 'tender'); let bills = 0, last = 0;
    for (let i = 0; i < 2000 && p.status === 'build'; i++) { step(); if (p.income > last) { bills++; last = p.income; } }
    return { beats, held, noPlot: both && sized && bigRate, auto, daily, signed: !!p, bills, prof: p.income - p.spent, done: p.status !== 'build' };
  });
  const ok = r.beats && r.held && r.noPlot && r.auto && r.daily && r.signed && r.done && r.bills > 10 && r.prof > 0 && !errors.length;
  console.log(`[tender] max margin beats housing=${r.beats}, manager held at table=${r.held}, big plot + tender table (sized, built at level rate)=${r.noPlot}, manager takes turns plot→tender=${r.auto}, daily tasks=${r.daily}, weekly payments=${r.bills}, profit>0=${r.prof > 0}, finished=${r.done}`);
  if (!ok) { console.error('[tender] government tender check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Tender bribe, limit hint and grant: the commission's limit lies inside the band shown and a refused bid narrows it,
// a taken bribe raises the limit and costs cash, a refused one loses the tender and reputation, a caught bribe is fined
// at delivery, and a rewarded ad pays a grant toward a BOT investment the firm can't afford.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    clearInterval(window.__kkTimer); S.cash = 1e6; S.auto = false; S.crew = { kalfa: 50, usta: 40, kalip: 30, pompa: 20 };
    for (let i = 0; i < 300 && busy(); i++) step();
    S.lv = TENDER_LV; S.listings = []; S.tenders = []; refillTenders();
    const t = S.tenders[0];
    // limit in the middle of its band: with a random limit near the top the refused bid can't narrow the band (flaky check)
    t.maxHak = Math.round((t.rng.hak[0] + t.rng.hak[1]) * 50) / 100;
    openTender(t.id); document.querySelector('[data-a="tmodel"][data-c="hak"]').click();
    const [lo0, hi0] = tRng(t, 'hak'), inBand = lo0 <= t.maxHak && t.maxHak <= hi0, zone = !!document.querySelector('.zone.tz .mb');
    TN.bid = Math.min(35, Math.ceil(t.maxHak * 100) + 1); tBid();
    const narrowed = tRng(t, 'hak')[1] < hi0 && tRng(t, 'hak')[1] >= t.maxHak;
    const rnd = Math.random, max0 = t.maxHak, cash0 = S.cash, iti0 = iti();
    Math.random = () => 0.99; document.querySelector('[data-a="tbribe"]').click();
    const taken = Math.abs(t.maxHak - max0 - BRIBE_UP) < 1e-9 && Math.abs(cash0 - S.cash - bribeCost(t)) < 1e-6 && S.bribes === 1;
    t.deal = { rate: t.maxHak }; renderTender(); document.querySelector('[data-a="tsign"]').click();
    const p = S.projects.find(x => x.kind === 'tender');
    Math.random = rnd; p.bribe.risk = 1; for (let i = 0; i < 2000 && p.status === 'build'; i++) step();
    const fined = p.fined > p.bribe.paid * BRIBE_FINE && iti() < iti0;
    // the fine waits for an appeal: an ad drops it, otherwise it is taken after FINE_SECS of play
    render(); const cF = S.cash, banner = !!document.querySelector('#away .fine [data-a="finead"]') && S.fine && S.fine.amt === p.fined;
    const placed = []; window.AndroidAds = { showRewarded: (pl, id) => { placed.push(pl); setTimeout(() => window.__adCb[id](true), 0); } };
    document.querySelector('[data-a="finead"]').click(); await new Promise(res => setTimeout(res, 50)); delete window.AndroidAds;
    const waived = !S.fine && S.cash === cF && placed[0] === 'fine';
    S.fine = { apt: 'x', amt: 10, left: FINE_SECS }; const cP = S.cash; for (let i = 0; i < FINE_SECS; i++) tick();
    const autoPaid = !S.fine && S.cash < cP;
    S.projects = S.projects.filter(x => x !== p); S.stageId = null;
    // refused bribe
    S.tenders = []; refillTenders(); const t2 = S.tenders[0]; openTender(t2.id); document.querySelector('[data-a="tmodel"][data-c="hak"]').click();
    const i1 = iti(); Math.random = () => 0; document.querySelector('[data-a="tbribe"]').click(); Math.random = rnd;
    const refused = !S.tenders.some(x => x.id === t2.id) && iti() < i1 && !TN;
    // grant toward a BOT investment
    S.tenders = []; let t3; for (let i = 0; i < 50 && !t3; i++) { const g = genTender(); if (INFRA[g.type].yid) t3 = g; }
    S.tenders = [t3]; S.cash = 0; openTender(t3.id); document.querySelector('[data-a="tmodel"][data-c="yid"]').click();
    const btn = !!document.querySelector('[data-a="tgrant"]'), offer = tGrantOffer(t3, 'yid'); takeTGrant();
    const grant = offer > 0 && Math.abs(S.cash - offer) < 1e-6 && S.cash <= tInv(t3, 'yid') + 1e-6;
    return { inBand, zone, narrowed, taken, fined, banner, waived, autoPaid, refused, btn, grant };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[bribe] limit in shown band=${r.inBand}, band drawn=${r.zone}, refusal narrows=${r.narrowed}, bribe raises limit=${r.taken}, caught at delivery fined=${r.fined}, fine banner=${r.banner}, ad drops fine=${r.waived}, unpaid fine taken=${r.autoPaid}, refused bribe loses tender=${r.refused}, tender grant button=${r.btn}, grant paid=${r.grant}`);
  if (!ok) { console.error('[bribe] tender bribe/hint/grant check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Mega projects: locked until firm level MEGA_LV (40) with MEGA_T tenders delivered, a stage is priced from real income
// and paid up front and runs on its own lane while the housing site keeps building, the finished project pays back
// more than it took, adds public impact and leaves a permanent bonus; one stage per project can start on a rewarded
// ad (stake unchanged); the research centre stays shut until the last mega project; an old save that had already
// started the chain below level 40 keeps it, with its old trivial price offered again.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    clearInterval(window.__kkTimer); S.auto = true; S.cash = 1e9; S.crew = { kalfa: 50, usta: 40, kalip: 30, pompa: 20 };
    S.lv = MEGA_LV; S.tDone = MEGA_T - 1; render();
    const locked = !document.getElementById('mWrap').hidden && !document.querySelector('[data-a="mfund"]') && /Unlocks at Firm level/.test(document.getElementById('mega').textContent);
    S.lv = MEGA_LV - 1; S.tDone = MEGA_T; render();
    const lv40 = !megaOpen() && /Unlocks at Firm level 40/.test(document.getElementById('mega').textContent);
    S.lv = MEGA_LV; S.incR = 5000; render();
    const btn = document.querySelector('[data-a="mfund"]'), cash0 = S.cash, cost = S.mega.cost, d = megaDef(0);
    const priced = Math.abs(cost - MEGA_K * 5000 * d.wk) < 1 && cost > MEGA_K * megaRate() * d.wk;
    btn.click();
    const paid = Math.abs(cash0 - S.cash - cost) < 1e-6 && S.mega.on;
    const pub0 = S.pub, td0 = S.tDone || 0, prof0 = S.profit; let stake = 0;
    let parallel = false;
    for (let st = 0; st < d.n; st++) {
      if (!S.mega.on) { S.cash += S.mega.cost; megaFund(null); }
      stake = S.mega.paid;
      for (let i = 0; i < d.wk + 2 && S.mega.n === 0; i++) { step(); if (busy() && S.mega.on) parallel = true; }
    }
    const pubOk = S.pub - pub0 - PUB_T * ((S.tDone || 0) - td0) === PUB_M;   // the estate manager may deliver tenders meanwhile
    const p0 = estSale('sub', 'std') / megaMul('sale'), income0 = brandMul() / megaMul('inc');
    const finished = S.mega.n === 1, bonus = megaMul('inc') > 1.09 && brandMul() > income0;
    render();
    const chip = /City hospital/.test(document.getElementById('mega').textContent);
    // research centre: shut until the last mega project
    const rp0 = (S.res && S.res.rp) || 0; step();
    const research = !resOpen() && ((S.res && S.res.rp) || 0) === rp0 && !document.querySelector('[data-a="research"]') && /opens once the International Space Research Centre/.test(document.getElementById('research').textContent);
    // ad start: the next project's first stage starts without cash, once
    Ads.showRewarded = () => Promise.resolve(true); render();
    const cashA = S.cash, adBtn = document.querySelector('[data-a="madstart"]'); adBtn.click(); await new Promise(r => setTimeout(r, 50));
    const adStart = S.mega.on && S.mega.ad && S.mega.paid === 0 && S.cash === cashA;
    for (let i = 0; i < megaDef(1).wk + 2 && S.mega.on; i++) step();
    render(); const adOnce = !S.mega.on && S.mega.st === 1 && !document.querySelector('[data-a="madstart"]') && !!document.querySelector('[data-a="mfund"]');
    // an old save at level 30 that had started the chain (gate was level 25), with a stage offered at the old price
    const old = JSON.parse(JSON.stringify(S)); delete old.tDone; delete old.pub; old.lv = 30; old.mega = { n: 1, st: 0, wk: 0, on: false, cost: 3, paid: 0 };
    return { old: JSON.stringify(old), lv40, priced, locked, paid, parallel, finished, bonus, chip, research, pubOk, adStart, adOnce, log: S.log.slice(0, 3).map(x => x.t || x).join(' | ') };
  });
  // load the old save in a fresh page, so nothing from the first page can write over it
  const ctx2 = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx2.addInitScript(o => { localStorage.setItem('kk-tycoon-lang-v1', 'en'); localStorage.setItem('kk-tycoon-v1', o); }, r.old);
  const page2 = await ctx2.newPage();
  page2.on('pageerror', e => errors.push(String(e)));
  await page2.goto(url); await page2.waitForTimeout(300);
  const old = await page2.evaluate(() => ({ open: megaOpen(), btn: !!document.querySelector('[data-a="mfund"]'), repriced: S.mega.cost > 3, pub: S.pub, lv: S.lv, tDone: S.tDone, mega: JSON.stringify(S.mega) }));
  const oldOk = old.open && old.btn && old.repriced && old.pub >= 100;
  if (!oldOk) console.error('[mega] old save: ' + JSON.stringify(old));
  const ok = r.lv40 && r.priced && r.locked && r.paid && r.parallel && r.finished && r.bonus && r.chip && r.research && r.pubOk && r.adStart && r.adOnce && oldOk && !errors.length;
  console.log(`[mega] locked below lv 40=${r.lv40}, locked without tenders=${r.locked}, priced from income=${r.priced}, stage paid up front=${r.paid}, ran beside housing=${r.parallel}, finished=${r.finished}, bonus applied=${r.bonus}, public impact=${r.pubOk}, shown as done=${r.chip}, research shut=${r.research}, ad start=${r.adStart}, ad once per project=${r.adOnce}, old save keeps chain + repriced=${oldOk}`);
  if (!ok) { console.error('[mega] mega project check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx2.close();
  await ctx.close();
}
// Research institute: hidden behind the first university tender, founded for cash, researches one technology at a
// time, and each finished one adds a buyable upgrade (Construction technologies) that really applies; locked ones stay hidden.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e9; S.lv = TENDER_LV; S.uniDone = 0; render();
    const locked = !document.getElementById('iWrap').hidden && !document.querySelector('[data-a="ifound"]') && /üniversite/.test(document.getElementById('inst').textContent);
    const hidden0 = !document.querySelector('[data-a="buy"][data-id^="i_"]') && !/İnşaat teknolojileri/.test(document.getElementById('upgrades').textContent);
    const okul = { kind: 'tender', type: 'okul', model: 'hak', months: 10, prog: 0, total: 1, spent: 0, billed: 0, income: 0, rate: .1, apt: 'X', id: 9001 };
    tenderDone(okul); render(); const stillLocked = !document.querySelector('[data-a="ifound"]');
    tenderDone({ ...okul, type: 'univ', id: 9002 }); render();
    const fb = document.querySelector('[data-a="ifound"]'), c0 = S.cash, fc = instFoundCost(); fb.click();
    const founded = !!S.inst && Math.abs(c0 - S.cash - fc) < 1e-6;
    const c1 = S.cash, rc = instResCost(), need = instSecs();
    document.querySelector('[data-a="istart"][data-id="scc"]').click();
    const started = S.inst.cur === 'scc' && Math.abs(c1 - S.cash - rc) < 1e-6 && !!document.querySelector('[data-a="istart"][data-id="prefab"][disabled]');
    // technologies wait for their firm level: bim (lv 24) has no button at lv 20 and can't be started
    const gated = !document.querySelector('[data-a="istart"][data-id="bim"]') && /Sv 24/.test(document.getElementById('inst').textContent);
    for (let i = 0; i < need + 2 && S.inst.cur; i++) step();
    render();
    instStart('bim', null); const gatedStart = !S.inst.cur;
    S.lv = 24; render(); const gateOpen = !!document.querySelector('[data-a="istart"][data-id="bim"]:not([disabled])'); S.lv = TENDER_LV; render();
    const done = S.inst.got.includes('scc') && !S.inst.cur && instSecs() > need;
    const btn = document.querySelector('[data-a="buy"][data-id="i_beton"]'), others = document.querySelectorAll('[data-a="buy"][data-id^="i_"]').length;
    const k0 = unitCost('sub'); btn.click(); const k1 = unitCost('sub');
    const applied = up('i_beton') === 1 && Math.abs(k1 / k0 - 0.98) < 1e-9;
    const old = JSON.parse(JSON.stringify(S)); delete old.uniDone; delete old.inst;
    old.projects.push({ ...okul, type: 'univ', id: 9003, status: 'operate', prog: 10, opLeft: 100, opInc: 0 });
    return { locked, hidden0, stillLocked, founded, started, done, gate: gated && gatedStart && gateOpen, shown: !!btn && others === 1, applied, old: JSON.stringify(old) };
  });
  const ctx2 = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx2.addInitScript(o => { localStorage.setItem('kk-tycoon-lang-v1', 'tr'); localStorage.setItem('kk-tycoon-v1', o); }, r.old);
  const page2 = await ctx2.newPage();
  page2.on('pageerror', e => errors.push(String(e)));
  await page2.goto(url); await page2.waitForTimeout(300);
  const old = await page2.evaluate(() => instOpen() && !!document.querySelector('[data-a="ifound"]'));
  const ok = r.locked && r.hidden0 && r.stillLocked && r.founded && r.started && r.done && r.gate && r.shown && r.applied && old && !errors.length;
  console.log(`[inst] locked before university=${r.locked && r.stillLocked}, tech upgrades hidden=${r.hidden0}, founded=${r.founded}, research paid + one at a time=${r.started}, finished=${r.done}, level gate=${r.gate}, unlocked upgrade shown=${r.shown}, applied=${r.applied}, old save=${old}`);
  if (!ok) { console.error('[inst] research institute check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx2.close();
  await ctx.close();
}
// Pace: a housing site can't finish faster than MIN_BUILD seconds however many crews you own, the crews panel says so,
// each level needs more experience than the last, and brand points add experience on handover.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e9; S.auto = true; S.crew = { kalfa: 6, usta: 4, robot: 50 };
    // a small plot that stays on the table: plot size follows cash, so one drawn now would be too big to hit the floor
    S.cash = 0.01; S.listings = [genListing()]; S.listings[0].ttl = 1e6; S.cash = 1e9;
    let p = null;
    for (let i = 0; i < 200 && !p; i++) { step(); p = S.projects.find(x => x.status === 'build'); }
    const id = p.id; let secs = 0; render();
    const note = /tam hızda/.test(document.getElementById('crews').textContent);
    while (S.projects.some(x => x.id === id && x.status === 'build') && secs < 500) { step(); secs++; }
    let grows = true; for (let L = 1; L < 60; L++) if (lvlNeed(L + 1) <= lvlNeed(L)) grows = false;
    S.lv = TENDER_LV; S.tenders = []; refillTenders();
    const tenderOk = S.tenders.length > 0 && m2ps() > 10 * lvRate() && S.tenders.every(t => t.m2Tot <= lvRate() * 140 + 500);
    P.brand = 10; const xp = brandXp();
    return { secs, note, grows, xp, l25: lvlNeed(25), tenderOk };
  });
  const ok = r.secs >= 29 && r.note && r.grows && r.tenderOk && Math.abs(r.xp - (1 + 0.03 * 40 * Math.log(1 + 10 / 40))) < 1e-9 && !errors.length;
  console.log(`[pace] capped build took ${r.secs}s (min 30), capped note=${r.note}, level need grows=${r.grows}, lv25 need=${r.l25}, brand 10 xp=x${r.xp}, tenders sized by level not raw speed=${r.tenderOk}`);
  if (!ok) { console.error('[pace] build floor / level curve check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Prestige: a refound adds every brand point this firm earned on top of the held ones (held 50, firm earned 51 → 101),
// and refounding right away gives nothing.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer);
    P.brand = 50; P.resets = 1; P.all = BRAND_BASE * Math.pow(200, 3); S.runEarned = 0;
    earn(BRAND_BASE * Math.pow(51, 3));
    const pend = brandPending(); setTab('up'); render();
    const shown = /\+51/.test(document.getElementById('brand').textContent);
    rebuildCompany(); const after = brand(), pend0 = brandPending();
    rebuildCompany(); const again = brand();
    // bonuses have diminishing returns: the first points count almost fully, doubling 160 points adds far less than double
    const soft = brEff(1) > 0.98 && brEff(160) < 1.6 * brEff(80) && brEff(320) > brEff(160);
    return { pend, shown, after, pend0, again, soft };
  });
  const ok = r.pend === 51 && r.shown && r.after === 101 && r.pend0 === 0 && r.again === 101 && r.soft && !errors.length;
  console.log(`[prestige] pending=${r.pend} (want 51), panel shows +51=${r.shown}, after refound=${r.after} (want 101), instant refound adds nothing=${r.again === 101}, diminishing bonus=${r.soft}`);
  if (!ok) { console.error('[prestige] refound points check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Space era, in the mega projects panel: the International Space Research Centre is the last mega project (no II tier,
// no further fund button); space stays locked until every institute technology is researched; then the fleet mines ore every second, a terraform
// phase needs both cash and ore, the finished planet returns the stake plus TF_PAY and adds its bonus, the research
// centre speeds up during a phase, and a save from before the space era opens it without errors.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.auto = true; S.cash = 1e9; S.lv = 40; S.tDone = MEGA_T;
    S.mega = { n: MEGA.length - 1, st: 0, wk: 0, on: false, cost: null, paid: 0 }; render();
    const last = MEGA[MEGA.length - 1].k === 'uzay';
    S.inst = { got: [], cur: null }; S.mega.n = MEGA.length; render();
    const c0 = S.cash; megaFund(null);
    const chainEnd = megaDone() && !S.mega.on && S.cash === c0 && !document.querySelector('[data-a="mfund"]') && !document.getElementById('sWrap') && !document.getElementById('space');
    const locked = chainEnd && last && !spaceOpen() && resOpen() && /needs every institute technology/.test(document.getElementById('mega').textContent);
    S.inst.got = INST.map(x => x.id); S.res = { rp: 0, got: [] }; render();
    // institute done but no basic space technologies: still locked; a technology that needs a basic one waits for it
    S.res.rp = 1e6; render();
    const reqWait = !spaceOpen() && !document.querySelector('[data-a="research"][data-id="roket"]'); window.research('roket', null);
    const baseFlat = resCostOf('motor') === RES_C0 && !S.res.got.includes('roket');
    for (const id of RES_BASE) window.research(id, null);
    const baseOk = RES_BASE.every(id => S.res.got.includes(id)) && Math.abs(S.res.rp - (1e6 - RES_BASE.length * RES_C0)) < 1e-6 && resCost() === RES_C0;
    const gated = reqWait && baseFlat && baseOk; render();
    const open = spaceOpen() && !!document.querySelector('#mega [data-a="sfund"]') && !!document.querySelector('#mega [data-a="ship"]');
    // research centre opens with the space era: a technology costs points and applies its bonus
    S.res = { rp: 0, got: [...RES_BASE] }; S.res.rp = resCost(); const sp0 = megaMul('mcost'); render();
    document.querySelector('[data-a="research"][data-id="robot"]').click();
    const research = resOpen() && S.res.got.includes('robot') && S.res.rp < 1 && Math.abs(megaMul('mcost') / sp0 - 0.95) < 1e-6 && !!document.querySelector('#research .techs li.own');
    const o0 = S.space.ore; step(); const mined = S.space.ore - o0 > 0;
    S.space.ore = 0; render(); const noOre = document.querySelector('[data-a="sfund"]').disabled; spaceFund(null); const heldByOre = !S.space.on;
    const ships0 = S.space.ships, cash0 = S.cash, sc = shipCost(); document.querySelector('[data-a="ship"]').click();
    const ship = S.space.ships === ships0 + 1 && Math.abs(cash0 - S.cash - sc) < 1e-6 && oreRate() > 0;
    const d = planetDef(0); let paid = 0, faster = false;
    for (let st = 0; st < d.n; st++) {
      S.space.ore += S.space.ore0; S.cash += S.space.cost; paid += S.space.cost;
      const rp0 = S.res.rp; spaceFund(null); if (st === 0) { const r0 = S.res.rp; step(); faster = S.res.rp - r0 === RES_RATE * RES_MEGA; }
      for (let i = 0; i < d.wk + 2 && spaceDone() === 0 && S.space.on; i++) step();
    }
    const done = spaceDone() === 1 && megaMul('ore') > 1.2;
    render();
    const chip = /The Moon/.test(document.getElementById('mega').textContent) && /1 planet/.test(document.getElementById('mCount').textContent);
    const wk0 = planetDef(1).wk, mc0 = megaMul('mcost'); S.res.got.push('roket'); render();
    const rocket = planetDef(1).wk < wk0 && megaMul('mcost') < mc0 && /Terraform time −10% · Terraform price −10%/.test(document.getElementById('research').textContent);
    const old = JSON.parse(JSON.stringify(S)); delete old.space; delete old.incR; delete old.incA;
    old.mega = { n: MEGA.length + 1, st: 2, wk: 3, on: true, cost: null, paid: 500, ad: false, v: 2 }; old.cash = 0; old.auto = false;
    return { old: JSON.stringify(old), locked, open, research, mined, noOre, heldByOre, ship, faster, done, chip, rocket, gated };
  });
  const ctx2 = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'tr-TR' });
  await ctx2.addInitScript(o => { localStorage.setItem('kk-tycoon-lang-v1', 'tr'); localStorage.setItem('kk-tycoon-v1', o); }, r.old);
  const page2 = await ctx2.newPage();
  page2.on('pageerror', e => errors.push(String(e)));
  await page2.goto(url); await page2.waitForTimeout(1500);
  const old = await page2.evaluate(() => spaceOpen() && !!S.space && !S.mega.on && !S.mega.paid && S.cash > 400 && /Terraform|terraform/.test(document.getElementById('mega').textContent));
  const ok = r.locked && r.open && r.research && r.mined && r.noOre && r.heldByOre && r.ship && r.faster && r.done && r.chip && r.rocket && r.gated && old && !errors.length;
  console.log(`[space] chain ends at space research centre + locked until institute done=${r.locked}, opens=${r.open}, research centre=${r.research}, fleet mines=${r.mined}, phase waits for ore=${r.noOre && r.heldByOre}, ship bought=${r.ship}, research faster=${r.faster}, planet done + bonus=${r.done}, shown as done=${r.chip}, rockets cut terraform time+price=${r.rocket}, basic space techs gate space (flat price, req)=${r.gated}, old save=${old}`);
  if (!ok) { console.error('[space] space era check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx2.close();
  await ctx.close();
}
// Money tiers: named up to desilyon / decillion, then aa, ab …; no e-notation even at 1e305 mn, and the phone HUD still fits.
for (const lang of ['tr', 'en']) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: lang === 'tr' ? 'tr-TR' : 'en-US' });
  await ctx.addInitScript(l => localStorage.setItem('kk-tycoon-lang-v1', l), lang);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const samples = Object.fromEntries([1.5e9, 123e12, 1e15, 2.5e27, 1e30, 1e33, 1e300].map(m => [m, fmt(m)]));
    const eNote = []; let wide = 0;
    for (let k = 3; k <= 305; k++) for (const v of [1, 9.99, 99.9, 999]) {
      const s = fmt(v * 10 ** k);
      if (/\de\d/.test(s)) eNote.push(s);
      wide = Math.max(wide, s.length);
    }
    // worst case for the HUD: three digits in a four-letter tier, negative cash, debt on
    S.cash = -888e15; S.debt = 888e15; render();
    const cut = [...document.querySelectorAll('#stats .stat span')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim());
    return { samples, eNote: eNote.slice(0, 5), wide, cut, overflow: document.documentElement.scrollWidth - innerWidth, hud: document.querySelector('#stats').innerText.replace(/\s+/g, ' ') };
  });
  const s = r.samples;
  const want = lang === 'tr'
    ? { 1.5e9: '₺1,50 katr', 123e12: '₺123 kent', 1e15: '₺1,00 seks', 2.5e27: '₺2,50 des', 1e30: '₺1,00 aa', 1e33: '₺1,00 ab' }
    : { 1.5e9: '$1.50Qa', 123e12: '$123Qi', 1e15: '$1.00Sx', 2.5e27: '$2.50Dc', 1e30: '$1.00aa', 1e33: '$1.00ab' };
  const wrong = Object.entries(want).filter(([k, v]) => s[k] !== v).map(([k, v]) => `${k}: ${s[k]} (want ${v})`);
  const ok = !errors.length && !r.eNote.length && !r.cut.length && r.overflow <= 0 && !wrong.length;
  console.log(`[money ${lang}] ${Object.values(s).join(' · ')}; e-notation up to 1e305 mn: ${r.eNote.join(' ') || 'none'}, longest ${r.wide} chars, cut HUD values: ${r.cut.join(' | ') || 'none'}, sideways overflow=${r.overflow}`);
  if (!ok) { console.error(`[money ${lang}] money tier check failed` + (wrong.length ? '\n  ' + wrong.join('\n  ') : '') + (errors.length ? '\n  ' + errors.join('\n  ') : '') + '\n  HUD: ' + r.hud); failed = true; }
  await ctx.close();
}
// Upgrades after tenders: housing runs all game (big projects), so only the night shift (raw crew speed, useless once
// plots build at the level rate) leaves the list at TENDER_LV and can't be bought; housing upgrades stay, and the research centre (open after the last mega project) sits in the Upgrades tab.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e12;
    const ids = () => [...document.querySelectorAll('#upgrades [data-a="buy"]')].map(b => b.dataset.id);
    S.lv = TENDER_LV - 1; render(); const before = ids();
    S.lv = TENDER_LV; S.projects = S.projects.filter(p => !(p.rentN > 0)); const crew0 = { ...S.crew }; S.crew.orbital = 100; render(); const after = ids();
    const hidden = before.includes('crew') && !after.includes('crew') && ['scout', 'lawyer', 'stock', 'presale', 'rentm'].every(id => after.includes(id));
    const kept = ['talk', 'arch', 'supp', 'rush', 'sales', 'design', 'pr', 'watch'].every(id => after.includes(id));
    const s0 = up('crew'); const fake = document.createElement('button'); fake.dataset.a = 'buy'; fake.dataset.id = 'crew'; document.body.appendChild(fake); fake.click(); fake.remove();
    const noBuy = up('crew') === s0;
    S.crew = { ...crew0 }; render(); const crewBack = !crewFull() && ids().includes('crew'); S.crew.orbital = 100; render();
    S.projects.push({ id: S.nextId++, status: 'rent', d: 'sub', q: 'std', U: 4, rentN: 4, dev: 4, sold: 0 }); render();
    const rentKept = ids().includes('rentm');
    S.tDone = MEGA_T; S.lv = MEGA_LV; S.mega = { n: MEGA.length, st: 0, wk: 0, on: false, cost: null, paid: 0, ad: false, v: 2 }; render();
    const res = !document.getElementById('resWrap').hidden && !!document.querySelector('#upView #research .techs') && !document.querySelector('#mega .techs');
    return { before: before.length, after: after.length, crewBack, hidden, kept, noBuy, rentKept, res };
  });
  const ok = r.crewBack && r.hidden && r.kept && r.noBuy && r.rentKept && r.res && !errors.length;
  console.log(`[upgrades] shown below/at tenders=${r.before}/${r.after}, night shift hidden while crews outrun the level=${r.hidden}, back when crews fall behind=${r.crewBack}, others kept=${r.kept}, hidden not buyable=${r.noBuy}, letting agency kept with rent=${r.rentKept}, research in upgrades tab=${r.res}`);
  if (!ok) { console.error('[upgrades] upgrades tab check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Orbital assembly base crew: can't be bought until the research centre researches it, the 3D-printing plant until the
// institute researches 3D concrete printing; crews already owned keep working.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.auto = false; S.lv = 40; S.tDone = MEGA_T; S.cash = 1e13; CREWX = true;   // crews list unfolded (it folds at full speed)
    S.crew = { baski: 1 }; S.res = { rp: 0, got: ['kenet'] }; S.mega = { n: MEGA.length, st: 0, wk: 0, on: false, cost: null, paid: 0, ad: false, v: 2 }; render();
    const btn = () => document.querySelector('[data-a="crew"][data-id="orbital"]');
    const lockedBtn = !!btn() && btn().disabled && /Research/.test(btn().textContent);
    buyCrew('orbital', null); const noBuy = crewN('orbital') === 0;
    S.res.rp = resCost(); render(); document.querySelector('[data-a="research"][data-id="orbital"]').click();
    const researched = S.res.got.includes('orbital') && crewOk(CREWS.find(c => c.id === 'orbital')) && /Unlocks crew/.test(document.getElementById('research').textContent);
    render(); const open = !!btn() && !btn().disabled;
    buyCrew('orbital', null); const bought = crewN('orbital') === 1;
    // an old save that owns some without the research keeps their m²/s
    S.res.got = []; const m = m2ps(); S.crew.orbital = 0; const kept = m2ps() < m;
    // 3D-printing plant: locked until the construction technologies institute researches 3D concrete printing
    S.crew = { robot: 1 }; S.inst = null; render();
    const bb = () => document.querySelector('[data-a="crew"][data-id="baski"]');
    const pLocked = !!bb() && bb().disabled && /institute researches 3D concrete printing/.test(bb().parentElement.textContent);
    buyCrew('baski', null); const pNoBuy = crewN('baski') === 0;
    S.inst = { got: ['baski'], cur: null, wk: 0, need: 0, c0: {} }; render();
    const pOpen = !!bb() && !bb().disabled; buyCrew('baski', null); const pBought = crewN('baski') === 1;
    const print = pLocked && pNoBuy && pOpen && pBought;
    return { lockedBtn, noBuy, researched, open, bought, kept, print };
  });
  const ok = r.lockedBtn && r.noBuy && r.researched && r.open && r.bought && r.kept && r.print && !errors.length;
  console.log(`[orbital] locked before research=${r.lockedBtn}, not buyable=${r.noBuy}, researched=${r.researched}, unlocked=${r.open}, bought=${r.bought}, owned keep working=${r.kept}, 3D-printing plant gated by institute=${r.print}`);
  if (!ok) { console.error('[orbital] orbital crew gate check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Buildings overlay: the rent pill opens "Your buildings" (rented flats and operating build-operate-transfer tenders),
// its value includes BOT income, tapping it again or ✕ goes back, and brand points stay out of the top bar.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.brand = 5; render();
    const noPill = !document.querySelector('#stats [data-c="bld"]');
    const onGame = !document.querySelector('#gameView #projects');
    S.projects.push({ id: S.nextId++, status: 'rent', d: 'sub', q: 'std', U: 4, fl: 2, upf: 2, o: 0, rentN: 4, dev: 4, sold: 0, income: 0, spent: 0 });
    S.projects.push({ id: S.nextId++, kind: 'tender', type: 'okul', model: 'yid', apt: 'Test school', status: 'operate', total: 1e6, rate: .2, prog: 10, months: 10, opLeft: 100, opInc: 0, income: 0, spent: 0 });
    render();
    const pill = document.querySelector('#stats [data-c="bld"]');
    const inc = Math.abs(rentRate() + yidRate() - (rentRate() + 1e6 * .2 / 12 * tenMul() / WEEKS)) < 1e-6 && yidRate() > 0;
    pill.click();
    const open = !document.getElementById('bldView').hidden && document.getElementById('gameView').hidden && document.querySelectorAll('#bldView .prow').length === 2;
    document.querySelector('#stats [data-c="bld"]').click();
    const back = document.getElementById('bldView').hidden && !document.getElementById('gameView').hidden;
    document.querySelector('#stats [data-c="bld"]').click(); document.querySelector('#bldView [data-a="setx"]').click();
    const closed = document.getElementById('bldView').hidden && TAB === 'game';
    const noBrand = !/Brand/.test(document.querySelector('#stats').innerText);
    return { noPill, onGame, inc, open, back, closed, noBrand };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[buildings] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[buildings] rent pill / buildings view check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Multi-touch: two fingers tapping the site at the same time each count as a tap.
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, locale: 'tr-TR' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const c = await page.evaluate(() => {
    let p; for (let i = 0; i < 300 && !(p = S.projects.find(x => x.status === 'build')); i++) step();
    S.cash = 1e15; p.pend = null; render();
    const r = document.querySelector('.stage-pic.tap').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: p.id, prog: p.prog };
  });
  const cdp = await ctx.newCDPSession(page);
  const T = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const A = { x: c.x - 40, y: c.y, id: 1 }, B = { x: c.x + 40, y: c.y, id: 2 };
  let n = 0;
  await page.exposeFunction('__tap', () => n++);
  await page.evaluate(() => { const o = rush; rush = (...a) => { __tap(); return o(...a); }; });
  for (let i = 0; i < 10; i++) { await T('touchStart', [A]); await T('touchStart', [A, B]); await T('touchEnd', [B]); await T('touchEnd', []); }
  await page.waitForTimeout(300);
  const ok = n === 20 && !errors.length;
  console.log(`[multitap] 10 two-finger taps counted ${n}/20`);
  if (!ok) { console.error('[multitap] multi-touch check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// No zoom: a two-finger pinch on a phone must leave the page at scale 1.
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(page);
  const T = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const P = d => [{ x: 180 - d, y: 400, id: 1 }, { x: 180 + d, y: 400, id: 2 }];
  await T('touchStart', P(20));
  for (let k = 1; k <= 10; k++) await T('touchMove', P(20 + k * 10));
  await T('touchEnd', []);
  await page.waitForTimeout(400);
  const scale = await page.evaluate(() => visualViewport.scale);
  const ok = scale === 1 && !errors.length;
  console.log(`[nozoom] scale after pinch=${scale}`);
  if (!ok) { console.error('[nozoom] pinch zoomed the page' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Daily tasks after a new company: a full wipe and a refound draw tasks and rewards for the new, small firm.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer);
    const big = () => { S.cash = 1e9; S.rank = 8; localStorage.removeItem(DKEY); D = null; dailyRollover(); };
    const small = () => D.list.every(c => c.reward <= rewardScale() * CH[c.k].w + 1) && netWorth() < 100;
    big(); const bigR = D.list[0].reward;
    CONF = 'wipe'; document.body.insertAdjacentHTML('beforeend', '<button id="__w" data-a="swipe"></button>'); document.getElementById('__w').click();
    const wipe = small() && bigR > 1e6;
    big(); D.list[0].done = true; D.list[0].p = D.list[0].goal; D.list[1].claimed = true; D.list[1].done = true; const claimedK = D.list[1].k;
    rebuildCompany();
    const refound = D.list[0].done && D.list[0].reward <= rewardScale() * CH[D.list[0].k].w + 1 && D.list[1].claimed && D.list[1].k === claimedK
      && D.list[2].reward <= rewardScale() * CH[D.list[2].k].w + 1;
    return { wipe, refound };
  });
  const ok = r.wipe && r.refound && !errors.length;
  console.log(`[dailyreset] full wipe rescales tasks=${r.wipe}, refound rescales unclaimed=${r.refound}`);
  if (!ok) { console.error('[dailyreset] daily task reset check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Plot size follows cash: a plot has as many blocks as cash pays for (at least one), capped by what crews build in MIN_SECS.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.lv = 8; S.crew = { kalfa: 6, usta: 4, kalip: 3, pompa: 60 };
    const cost = l => unitsOf(l) * unitCost(l.d), bU = l => floorsOf(l) * l.upf;
    S.cash = 0.01; const poor = Array.from({ length: 20 }, genListing).every(l => l.blocks === 1);
    S.cash = 1e5; const mid = Array.from({ length: 20 }, genListing);
    const fits = mid.every(l => l.blocks === 1 || cost(l) <= S.cash + 1e-6) && mid.some(l => l.blocks > 1);
    S.cash = 1e12; const rich = Array.from({ length: 20 }, genListing);
    const crewCap = rich.every(l => l.blocks === Math.max(1, Math.ceil(m2ps() * MIN_SECS / (bU(l) * 100))));
    return { poor, fits, crewCap };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[cashplot] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[cashplot] plot size by cash check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// No money from nowhere: the estate manager never sells your flats off-plan. A site short of cash stops; plots are cut
// down to what cash pays for (×LUMP_K on levels 2–9), and the manager passes over a plot the cash on hand can't pay for.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.lv = 6; S.auto = true; S.cash = 1e4; S.listings = [];
    const cost = l => unitsOf(l) * unitCost(l.d);
    const l = genListing(); S.listings = [l]; const p = signDeal(l, Math.max(1, resF(l)), 0, 'std');
    S.cash = 0; const earned = P.all || 0; for (let i = 0; i < 10; i++) step();
    const stops = p.stalled && p.sold === 0 && (P.all || 0) === earned;
    S.projects = []; S.cash = 50;
    const small = Array.from({ length: 30 }, genListing), shrunk = small.every(x => x.small || cost(x) <= S.cash * cashK());
    const big = genListing(); big.small = false; big.blocks = 40; S.cash = cost(big) / cashK() * 0.5;
    const passes = autoPlan(big) == null;
    return { stops, shrunk, passes };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[nopresell] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[nopresell] no auto off-plan check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Early levels pay each construction stage in one lump when it starts; a site short of the next stage's bill waits at
// once, the grant ad covers that gap, and from LUMP_LV on sites pay week by week again.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.lv = 3; S.auto = false; S.cash = 1e4; S.projects = []; S.listings = [];
    const l = genListing(); S.listings = [l]; const p = signDeal(l, Math.max(1, resF(l)), 0, 'std'); S.listings = [];
    const due0 = stageDue(p), c0 = S.cash; step();
    const lumpPaid = due0 > 0 && Math.abs(c0 - S.cash - due0) < 1e-6 && Math.abs(p.paidM2 - PHASES[1][0] * p.m2Tot) < 1e-6;
    const c1 = S.cash; step(); const freeInStage = S.cash === c1 && p.m2Done > 0;
    while (p.m2Done < p.paidM2 - 1e-6) step();
    S.cash = stageDue(p) * 0.4; step();
    const waits = p.stalled && p.due > 0 && /stage needs/.test(NEWS[0]?.t || '');
    render(); const shown = /Stage bill/.test(document.body.innerText) && !!document.querySelector('[data-a="grant"]');
    const g = grantOffer(p); takeGrant(p.id); step();
    const grantCovers = g >= p.due - 1e-9 || !p.stalled; const resumed = !p.stalled && p.paidM2 > PHASES[1][0] * p.m2Tot;
    S.lv = LUMP_LV; while (p.m2Done < p.paidM2 - 1e-6 && p.status === 'build') step();
    S.cash = 1e6; S.week = 0; const c2 = S.cash, d2 = p.m2Done, cpm = costPerM2(p); step();
    const weekly = p.status !== 'build' || (p.m2Done > d2 && Math.abs((c2 - S.cash) / ((p.m2Done - d2) * cpm) - 1) < 1e-6);
    // a site a few hundred lira short still gets a grant button
    S.lv = 12; const l2 = genListing(); const q = signDeal(l2, 1, 0, 'std'); q.m2Done = q.m2Tot - 1; S.cash = 0;
    const tiny = grantOffer(q) >= 0.5;
    S.lv = 1; S.projects = []; S.cash = 15; const lv1 = Array.from({ length: 20 }, genListing).every(x => x.small || unitsOf(x) * unitCost(x.d) <= S.cash);
    return { lumpPaid, freeInStage, waits, shown, grantCovers, resumed, weekly, tiny, lv1 };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[lump] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[lump] stage lump-sum check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Rented buildings make new housing builds dearer: +RENT_COST each, capped at RENT_COST_MAX; rent itself is unchanged.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.projects = S.projects.filter(p => !(p.rentN > 0));
    const c0 = unitCost('sub'), h0 = housingM2();
    const mk = () => S.projects.push({ id: S.nextId++, status: 'rent', d: 'sub', q: 'std', U: 4, fl: 2, upf: 2, o: 0, rentN: 4, dev: 4, sold: 0, income: 0, spent: 0 });
    for (let i = 0; i < 10; i++) mk();
    const ten = Math.abs(unitCost('sub') / c0 - (1 + 10 * RENT_COST)) < 1e-9;
    const p = S.projects[S.projects.length - 1], rentSame = Math.abs(rentOf(p) - 4 * priceOf(p) * RENT_M * (1 + E('rentm')) * megaMul('rent')) < 1e-9;
    const tenderSame = Math.abs(housingM2() - h0) < 1e-12;
    for (let i = 0; i < 500; i++) mk();
    const cap = Math.abs(unitCost('sub') / c0 - RENT_COST_MAX) < 1e-9 && /rent \+200%/.test(rentCostTag());
    return { ten, rentSame, tenderSame, cap };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[rentcost] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[rentcost] rent portfolio build cost check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Night watchman: each level waits for a firm level (WATCH_LV); the card shows the level needed, buying is refused
// until then, and it works once the firm gets there.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer);
    S.cash = 1e15; S.lv = 9; S.up.watch = 2; render();
    const btn = () => document.querySelector('[data-a="buy"][data-id="watch"]');
    const gated = btn().disabled && /Lv 10/.test(btn().textContent);
    btn().disabled = false; btn().click(); const refused = up('watch') === 2;
    S.lv = 10; render(); const open = !btn().disabled; btn().click(); const bought = up('watch') === 3 && offCap() === 4 * 3600;
    return { gated, refused, open, bought, need: WATCH_LV.join(',') };
  });
  const ok = r.gated && r.refused && r.open && r.bought && !errors.length;
  console.log(`[watchman] firm levels ${r.need}: lv 3 gated at firm lv 9=${r.gated}, refused=${r.refused}, open at lv 10=${r.open}, bought=${r.bought}`);
  if (!ok) { console.error('[watchman] Night watchman level gate check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Review fixes (2026-12-22): nothing past housing pays out in housing terms, slim ad strip, badge = new only, crews fold
// at full speed, handover rule in one place, daily task rewards follow the firm until claimed, seismic cert widens band.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, locale: 'en-US' });
  await ctx.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'en'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.auto = false;
    const dead = ['sale', 'rent', 'spd'];
    const bs = [...MEGA.map(m => m.b), ...RES.map(x => x.b).filter(Boolean), ...PLANETS.map(x => x.b), ...EXO_B];
    const instUp = INST.map(x => UPG.find(u => u.id === x.up));
    const noHousing = bs.every(b => !dead.includes(b[0])) && instUp.every(u => !['sale', 'rent'].includes(u.mk)) && presellK() === Math.min(0.95, 0.7 + E('presale'))
      && INST.every(x => x.tag) && !!document.querySelector('#iWrap, #upView') ;
    // ad strip: nothing before the first site, then one Speed pill, Rent only with rent (or running)
    S.projects = []; S.listings = []; render(); const pre = document.getElementById('boosts').textContent.trim() === '';
    S.lv = 2; render(); const pills = [...document.querySelectorAll('#boosts .bpill')].map(b => b.dataset.c).join(',');
    S.boost = { rent: Date.now() + 60000 }; render(); const rentOn = document.querySelectorAll('#boosts .bpill').length === 2;
    const ads = pre && pills === 'speed' && rentOn;
    // badge: upgrade levels affordable when the game opened count as seen; a newly affordable level lights it; opening the tab clears it
    S.boost = {}; S.cash = 15; render(); const b0 = document.getElementById('upBadge').hidden;
    S.cash = 1e6; S.up.talk = (S.up.talk || 0) + 1; render(); const b1 = !document.getElementById('upBadge').hidden && +document.getElementById('upBadge').textContent > 0;
    setTab('up'); render(); setTab('game'); render(); const b2 = document.getElementById('upBadge').hidden || instCanAct();
    const badge = b0 && b1 && b2;
    // crews fold once housing is over and they outrun what a tender can use
    S.lv = TENDER_LV; S.crew = { kalfa: 1e7 }; CREWX = false; setTab('up'); render();
    const folded = !!document.querySelector('#crews .crewfull') && !document.querySelector('[data-a="crew"]');
    document.querySelector('[data-a="crewx"]').click(); const unfold = !!document.querySelector('[data-a="crew"]');
    const crews = folded && unfold;
    // handover rule: not in settings; on the buildings screen while no housing site shows it (housing runs all game)
    setTab('set'); const noSet = !document.getElementById('setPolicy') && !/On handover/.test(document.getElementById('setView').textContent);
    setTab('bld'); render(); const noBld = !busy() && /On handover/.test(document.getElementById('policyBar').textContent); setTab('game');
    const policy = noSet && noBld;
    // daily task reward is redrawn up to the firm's size when claimed
    const c = D.list[0], r0 = c.reward; S.cash = 1e12; const grows = chReward(c) > r0;
    c.done = true; const cash0 = S.cash; claim(0); const paid = S.cash - cash0, task = grows && paid > r0 && c.reward === paid;
    // seismic certificate: +points on the commission band of new tenders
    const rnd = Math.random, seed = () => { let x = 7; Math.random = () => (x = (x * 16807) % 2147483647) / 2147483647; };   // same draws for both (a constant would loop name picks)
    seed(); S.up.i_deprem = 0; const t0 = genTender(); seed(); S.up.i_deprem = 5; const t1 = genTender(); Math.random = rnd;
    const band = Math.abs((t1.maxHak - t0.maxHak) * 100 - E('i_deprem')) < 1e-6 && E('i_deprem') > 0;
    return { noHousing, ads, badge, crews, policy, task, band };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[review] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[review] review fixes check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
// Cookie Clicker-style curve: past TENDER_LV each level makes projects LV_G× bigger; a firm whose crews fall behind
// gets plots sized from its crews (no stall); brand points ignore the level growth; the crew ladder goes on past the orbital base.
{
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    clearInterval(window.__kkTimer); S.cash = 1e15;
    const at = L => { S.lv = L; return lvRate(); };
    const grows = at(41) / at(40) >= LV_G && at(TENDER_LV) / at(TENDER_LV - 1) < LV_G;
    S.lv = 40; S.crew = { kalfa: 10 }; S.listings = []; S.projects = []; const l = genListing();
    const bm2 = (l.fl + Math.floor(E('arch') + 1e-9)) * l.upf * 100, sized = l.big && l.blocks * bm2 <= Math.max(bm2, m2ps() * BIG_SECS[1] * 1.5) && l.blocks * bm2 < lvRate() * BIG_SECS[0];
    S.runEarned = 0; S.runBrand = 0; earn(1e6 * lvGrow(40)); const brandOk = Math.abs(brandEarned() - 1e6) < 1;
    S.res = { rp: 0, got: ['orbital'] }; S.mega = { n: 0 }; S.space = { n: 0 };
    const ladder = crewOk(CREWS.find(c => c.id === 'nano')) && !crewOk(CREWS.find(c => c.id === 'kuantum')) && !crewOk(CREWS.find(c => c.id === 'dyson'));
    return { grows, sized, brandOk, ladder, crewG: CREW_G === 1.15 };
  });
  const ok = Object.values(r).every(Boolean) && !errors.length;
  console.log(`[curve] ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  if (!ok) { console.error('[curve] level growth check failed' + (errors.length ? ':\n  ' + errors.join('\n  ') : '')); failed = true; }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
