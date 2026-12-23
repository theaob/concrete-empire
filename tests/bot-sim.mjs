// Bot simulation: plays a fresh company for N game hours (1 step = 1 s) with a simple greedy policy and prints
// milestones and income per hour. Not part of CI; used to check pacing after balance changes.
// Usage: node tests/bot-sim.mjs [hours=30] [path/to/index.html] [js run in the page first, for experiments]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const hours = +(process.argv[2] || 30);
const url = pathToFileURL(resolve(process.argv[3] || 'game/index.html')).href;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
await page.goto(url);
await page.waitForTimeout(300);
await page.evaluate(() => { clearInterval(window.__kkTimer); clearInterval(window.__kkDay); window.save = () => {}; window.render = () => {};
  Math.random = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); });
if (process.argv[4]) await page.evaluate(process.argv[4]);
const out = await page.evaluate(async (hours) => {
  const log = [], ms = {}, mark = (k, t) => { if (ms[k] == null) ms[k] = t; };
  S.auto = true; let alt = 0;
  const hr = t => (t / 3600).toFixed(2);
  let lastAll = P.all || 0, buys = 0;
  for (let t = 1; t <= hours * 3600; t++) {
    step();
    if (t % 5 === 0) {
      // crews and upgrades: cheapest first, keep what the running site still needs plus 75 % of the rest.
      // Nobody sells flats off-plan for you (since the estate manager stopped doing it), so a stalled site gets
      // one tap of the off-plan button, like a player would.
      // saving up: while a mega project stage or a planet phase waits for cash, keep that money too
      const save = (typeof megaOpen === 'function' && megaOpen() && !megaDone() && !megaOffer().on ? megaOffer().cost || 0 : 0)
        + (typeof spaceOpen === 'function' && spaceOpen() && !spaceOffer().on ? spaceOffer().cost || 0 : 0);
      const reserve = save + S.projects.filter(p => p.status === 'build' && p.kind !== 'tender').reduce((a, p) => a + m2Left(p) * costPerM2(p), 0);
      for (const p of S.projects) if (p.status === 'build' && p.stalled && p.kind !== 'tender' && p.sold < p.dev) presellN(p, 1);
      for (let k = 0; k < 4; k++) {
        const opts = [...CREWS.filter(c => typeof crewOk !== 'function' || crewOk(c)).map(c => ({ c: crewCost(c), f: () => { buys++; S.cash -= crewCost(c); S.crew[c.id] = crewN(c.id) + 1; } })),
          ...UPG.filter(u => upgOn(u) && !upMax(u) && (typeof upWait !== 'function' || !upWait(u))).map(u => ({ c: upCost(u, up(u.id)), f: () => { buys++; S.cash -= upCost(u, up(u.id)); S.up[u.id] = up(u.id) + 1; } }))];
        opts.sort((a, b) => a.c - b.c); if (opts[0].c <= (S.cash - reserve) * 0.25) opts[0].f(); else break;
      }
      // tenders: when the site is free, take every other one at the commission's best margin
      if (!busy() && firmLv() >= TENDER_LV && (S.tenders || []).length && (alt++ % 2 === 0)) {
        const tn = S.tenders[0]; openTender(tn.id); tn.model = 'hak'; tn.deal = { rate: tn.maxHak }; tSign(); TN = null;
      }
      if (typeof instOpen === 'function' && instOpen()) {
        mark('1st university', t);
        if (!S.inst && instFoundCost() <= S.cash * 0.5) instFound(null);
        if (S.inst) { mark('institute founded', t); const nx = INST.find(x => !S.inst.got.includes(x.id) && (typeof instLvOk !== 'function' || instLvOk(x)));
          if (nx && !S.inst.cur && instResCost() <= S.cash * 0.5) instStart(nx.id, null);
          if (S.inst.got.length >= INST.length) mark('institute all researched', t); for (let i = 1; i <= 8; i++) if (S.inst.got.length >= i) mark('tech ' + i, t); }
      }
      if (typeof megaOpen === 'function' && megaOpen()) {
        mark('mega open', t); const m = megaOffer(); if (!m.on && m.cost != null && S.cash >= m.cost) megaFund(null);
        if (S.mega.n >= 1) mark('1st mega done', t); if (S.mega.n >= 8) mark('last mega (space research centre) done', t);
        const r = resS(); const ids = [...RES.map(x => x.id), resNextDeep()];
        const id = ids.find(x => !r.got.includes(x) && (RES.some(y => y.id === x) || r.got.length >= RES.length)); if (id && r.rp >= resCost()) research(id, null);
      }
      if (typeof spaceOpen === 'function' && spaceOpen()) {
        mark('space open', t); const s = spaceOffer();
        if (!s.on && s.cost != null && S.cash >= s.cost && s.ore >= s.ore0) spaceFund(null);
        // a ship when ore holds the next phase back (or will by the end of this one)
        const need = s.ore0 != null ? s.ore0 : Math.ceil(ORE_K * planetDef(s.n).wk * planetDef(s.n).oreG), endOre = s.ore + (s.on ? oreRate() * (planetDef(s.n).wk - s.wk) : 0);
        if (endOre < need && shipCost() <= S.cash * 0.3) buyShip(null);
        for (let i = 1; i <= 12; i++) if (spaceDone() >= i) mark('planet ' + i, t);
      }
    }
    if (t % 3600 === 0) {
      const all = P.all || 0;
      log.push(`h${t / 3600}: lv ${firmLv()} cash ${fmt(S.cash)} earned/h ${fmt(all - lastAll)} rate ${fmt(megaRate())}/s brand pts ${brandTotal()} buys ${buys} crews/level cap ${(m2ps() / lvRate()).toFixed(2)} mega ${S.mega ? S.mega.n : 0}${typeof spaceOpen === 'function' && spaceOpen() ? ` | planets ${spaceDone()} phase ${S.space.st} ships ${S.space.ships} ore ${fmtM2(S.space.ore)}${S.space.ore0 ? '/' + fmtM2(S.space.ore0) : ''} ${S.space.on ? 'on' : S.cash < (S.space.cost || 0) ? 'need cash' : 'need ore'}` : ''}`);
      lastAll = all; buys = 0;
    }
    for (const L of [10, 20, 25, 30, 35, 40, 45, 50]) if (firmLv() >= L) mark('lv' + L, t);
    if (t % 20000 === 0) await new Promise(r => setTimeout(r, 0));
  }
  return { log, ms: Object.entries(ms).map(([k, v]) => `${k}: ${hr(v)} h`) };
}, hours);
console.log(out.log.join('\n')); console.log(out.ms.join('\n'));
await browser.close();
