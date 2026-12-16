// Runs the bot from tests/bot-sim.mjs (fixed seed) and saves localStorage at the given game hours to saves.json.
// Usage: node tools/store-shots/gen-saves.mjs 0.08 0.5 4 12 21 32
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const repo = new URL('../..', import.meta.url).pathname;
const cps = process.argv.slice(2).map(Number); // hours
const src = readFileSync(repo + '/tests/bot-sim.mjs', 'utf8');
let body = src.slice(src.indexOf('async (hours) => {'), src.indexOf('}, hours);') + 1);
body = body.replace('if (t % 3600 === 0) {', 'if (window.__cp.includes(t)) { window.__dumps[t] = window.__dump(); }\n    if (t % 3600 === 0) {');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.addInitScript(() => localStorage.setItem('kk-tycoon-lang-v1', 'tr'));
await page.goto(pathToFileURL(repo + '/game/index.html').href);
await page.waitForTimeout(300);
await page.evaluate((cps) => { const rs = window.save; clearInterval(window.__kkTimer); clearInterval(window.__kkDay); window.save = () => {}; window.render = () => {};
  Math.random = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  window.__cp = cps.map(h => Math.round(h * 3600)); window.__dumps = {};
  window.__dump = () => { rs(); try { saveDaily(); } catch (e) {} const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; }; }, cps);
const hours = Math.max(...cps) + 0.001;
const fn = eval('(' + body + ')');
await page.evaluate(fn, hours);
const d = await page.evaluate(() => window.__dumps);
writeFileSync(new URL('saves.json', import.meta.url), JSON.stringify(d));
console.log(Object.keys(d));
await browser.close();
