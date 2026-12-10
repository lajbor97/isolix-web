// Záznam hero videa pro isolix.ch – demo firma „Muster Isolierungen AG“ (vymyšlená data).
// Spuštění:  cd video/record && npm install && node record.mjs   (pak node cut.mjs)
// Potřebuje Google Chrome (PW_CHANNEL=chrome, výchozí) a soubor demo.env.
// Bühne (stage.html) = tmavé pozadí jako hero webu, v ní kancelář (iframe) a mobil (iframe).
// Snímky jdou přes CDP screencast do out/frames, časy do out/frames/times.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { DIR, APP, env, session, rest } from './lib.mjs';

const E = env();
const OUT = path.join(DIR, 'out', 'frames');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const SITE = 'demo_s_seefeld';
const NEW = { sys: 'WW', dim: '35/30', meter: '24.5', mat: 'Armaflex' };
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });

const worker = await session(E.DEMO_WORKER_EMAIL, E.DEMO_WORKER_PW);
const boss = await session(E.DEMO_BOSS_EMAIL, E.DEMO_BOSS_PW);

// úklid po minulém záznamu (řádek z videa + dnešní den)
async function cleanup() {
  await rest(worker, 'PATCH', `measure_rows?site_id=eq.${SITE}&dim=eq.${encodeURIComponent(NEW.dim)}&meter=eq.${NEW.meter}&deleted=eq.false`, { deleted: true });
  await rest(worker, 'PATCH', `work_days?user_id=eq.${worker.user.id}&day=eq.${today}`, { deleted: true });
}
await cleanup();

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true });
await ctx.addInitScript(([w, b]) => {
  try {
    if (location.hostname === 'stage.test') return;
    if (!localStorage.getItem('isolix.auth.v1')) localStorage.setItem('isolix.auth.v1', w);
    if (!localStorage.getItem('isolix.office.auth.v1')) localStorage.setItem('isolix.office.auth.v1', b);
  } catch (e) { /* nic */ }
}, [JSON.stringify(worker), JSON.stringify(boss)]);
await ctx.route('http://stage.test/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(DIR, 'stage.html')) }));

const page = await ctx.newPage();
await page.goto('http://stage.test/');
await page.evaluate(([app]) => {
  document.getElementById('office').src = app + 'kancelar/#/';
  document.getElementById('mobile').src = app + '#/';
}, [APP]);
const mob = page.frameLocator('#mobile');
const off = page.frameLocator('#office');
const mobFrame = () => page.frames().find(f => f.url().startsWith(APP) && !f.url().includes('/kancelar/'));
const offFrame = () => page.frames().find(f => f.url().includes('/kancelar/'));
await mob.getByText('Wohnüberbauung Seefeld').first().waitFor({ timeout: 30000 });
await off.getByText('Laufende Baustellen').first().waitFor({ timeout: 30000 });
await mobFrame().evaluate(() => { S.settings.lang = 'de'; save(); render(); });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);

// ---------- pomocníci ----------
const wait = ms => page.waitForTimeout(ms);
async function tap(loc, pause = 350) {
  const el = loc.first();
  const fid = loc === undefined ? '' : (String(loc).includes("'#office'") ? 'office' : 'mobile');
  await el.scrollIntoViewIfNeeded();
  await wait(120);
  // souřadnice v iframu → na Bühne (iframe je zmenšený transformací)
  const r = await el.evaluate(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await page.evaluate(([id, x, y]) => {
    const f = document.getElementById(id), b = f.getBoundingClientRect(), k = b.width / f.offsetWidth;
    STAGE.tap(b.left + x * k, b.top + y * k);
  }, [fid, r[0], r[1]]);
  await wait(220);
  // iframy jsou ve Bühne zmenšené (transform) → klik myší by netrefil, klikne se přímo na prvek
  await el.evaluate(e => { e.focus && e.focus(); e.click(); });
  await wait(pause);
}
async function typeIn(loc, text) {
  await tap(loc, 150);
  await loc.first().fill('');
  await loc.first().pressSequentially(text, { delay: 110 });
  await wait(300);
}
const stage = (fn, ...a) => page.evaluate(([f, args]) => STAGE[f](...args), [fn, a]);
const smoothScroll = (frame, y) => frame.evaluate(dy => window.scrollBy({ top: dy, behavior: 'smooth' }), y);

// ---------- screencast ----------
const cdp = await ctx.newCDPSession(page);
const times = [];
let n = 0;
cdp.on('Page.screencastFrame', async f => {
  const name = String(n++).padStart(5, '0') + '.jpg';
  fs.writeFileSync(path.join(OUT, name), Buffer.from(f.data, 'base64'));
  times.push([name, f.metadata.timestamp]);
  try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) { /* konec */ }
});
const marks = {};
const mark = k => { marks[k] = Date.now() / 1000; };
await stage('cls', 'pc', 'dim', true);
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 2400, maxHeight: 1800, everyNthFrame: 1 });
mark('start');

// 1 · Baustelle öffnen
await stage('label', 1, 'Baustelle öffnen');
await wait(1600);
await tap(mob.locator('a', { hasText: 'Wohnüberbauung Seefeld' }), 1400);
await smoothScroll(mobFrame(), 260); await wait(1300);
await smoothScroll(mobFrame(), -260); await wait(900);

// 2 · Ausmass erfassen
mark('ch2');
await stage('label', 2, 'Ausmass erfassen');
await wait(700);
await tap(mob.getByText('Zeile hinzufügen'), 700);
await tap(mob.locator(`[data-a="rowSys"][data-v="${NEW.sys}"]`));
await typeIn(mob.locator('#r-dim'), NEW.dim);
await typeIn(mob.locator('#r-meter'), NEW.meter);
await tap(mob.locator(`[data-a="rowMat"][data-v="${NEW.mat}"]`));
for (let i = 0; i < 3; i++) await tap(mob.locator('[data-a="rowCnt"][data-k="b90"][data-d="1"]'), 180);
await tap(mob.locator('[data-a="rowCnt"][data-k="t"][data-d="1"]'), 250);
await tap(mob.locator('.foot [data-a="rowSave"]:not([data-next])'), 1800);

// 3 · Stunden eintragen
mark('ch3');
await stage('label', 3, 'Stunden eintragen');
await wait(600);
await tap(mob.locator('.hdr .iconbtn').first(), 700);
await tap(mob.locator('a[href="#/dochazka"]'), 1000);
await tap(mob.locator('[data-a="stdDay"]'), 1300);
await smoothScroll(mobFrame(), 330); await wait(1500);

// mezitím: počkat na odeslání řádku a připravit kancelář na stavbě (je ztmavená)
for (let i = 0; i < 40; i++) {
  const r = await fetch(`https://siuwsxziurmncxjduswm.supabase.co/rest/v1/measure_rows?select=id&site_id=eq.${SITE}&dim=eq.${encodeURIComponent(NEW.dim)}&deleted=eq.false`,
    { headers: { apikey: 'sb_publishable_ztp-6cE8kflo0TbnWW3uSg_ERLRHLRi', Authorization: 'Bearer ' + boss.access_token } }).then(x => x.json());
  if (r.length) break;
  await wait(300);
}
await offFrame().evaluate(s => { location.hash = '#/stavba/' + s; }, SITE);
await off.getByText(NEW.dim).first().waitFor({ timeout: 15000 });
await wait(400);

// 4 · Im Büro: sehen & exportieren
mark('ch4');
await stage('label', 4, 'Im Büro: sehen & exportieren');
await stage('cls', 'phone', 'away', true);
await stage('cls', 'pc', 'dim', false);
await stage('cls', 'pc', 'big', true);
await wait(1300);
await offFrame().evaluate(dim => {
  const tr = [...document.querySelectorAll('tr')].find(t => [...t.cells].some(c => c.textContent.trim() === dim));
  if (tr) { tr.style.transition = 'background .5s'; tr.style.background = '#FFE58A'; }
}, NEW.dim);
await wait(2000);
const dlP = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
await tap(off.locator('[data-a="exportSite"]'), 300);
const dl = await dlP;
await stage('dl', dl ? dl.suggestedFilename() : 'Ausmass.xlsx');
await wait(2200);
await tap(off.locator('[data-a="pdfSite"]'), 900);
const pdfHtml = await offFrame().evaluate(() => {
  const f = document.getElementById('print-frame');
  return f && f.contentDocument ? f.contentDocument.documentElement.outerHTML : '';
});
if (pdfHtml) {
  await stage('pdf', pdfHtml);
  await wait(500);
  await stage('cls', 'dl', 'out', true);
  await stage('cls', 'sheet', 'out', false);
  await stage('cls', 'sheettag', 'out', false);
}
await wait(3600);
mark('end');

await cdp.send('Page.stopScreencast');
await wait(300);
fs.writeFileSync(path.join(OUT, 'times.json'), JSON.stringify({ times, marks }, null, 1));
await browser.close();
await cleanup();
console.log('Hotovo:', times.length, 'snímků,', (marks.end - marks.start).toFixed(1), 's');
