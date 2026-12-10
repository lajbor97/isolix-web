// Záznam hero videa pro isolix.ch – demo firma „Muster Isolierungen AG“ (vymyšlená data).
// Spuštění:  cd video/record && npm install && node record.mjs   (pak node cut.mjs)
// Potřebuje Google Chrome (PW_CHANNEL=chrome, výchozí) a soubor demo.env.
// Bühne (stage.html, 16:10, světlá) = kancelář (iframe) + mobil (iframe), bez štítků – ty dává web.
// Kapitoly jako na webu (návrh 3): 1 Baustellen · 2 Ausmass · 3 Arbeitszeit · 4 Brandschutz.
// Snímky jdou přes CDP screencast do out/frames, časy + začátky kapitol do out/frames/times.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { DIR, APP, env, session, rest } from './lib.mjs';

const E = env();
const OUT = path.join(DIR, 'out', 'frames');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const SITE = 'demo_s_seefeld', BS = 'demo_s_spital';
const NEW = { sys: 'WW', dim: '35/30', meter: '24.5', mat: 'Armaflex' };
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
const SB = 'https://siuwsxziurmncxjduswm.supabase.co/rest/v1/';
const KEY = 'sb_publishable_ztp-6cE8kflo0TbnWW3uSg_ERLRHLRi';

const worker = await session(E.DEMO_WORKER_EMAIL, E.DEMO_WORKER_PW);
const boss = await session(E.DEMO_BOSS_EMAIL, E.DEMO_BOSS_PW);

// úklid po minulém záznamu (řádek z videa + dnešní den)
async function cleanup() {
  await rest(worker, 'PATCH', `measure_rows?site_id=eq.${SITE}&dim=eq.${encodeURIComponent(NEW.dim)}&meter=eq.${NEW.meter}&deleted=eq.false`, { deleted: true });
  await rest(worker, 'PATCH', `work_days?user_id=eq.${worker.user.id}&day=eq.${today}`, { deleted: true });
}
async function waitServer(q) { // počkat, až mobil odešle data na server
  for (let i = 0; i < 50; i++) {
    const r = await fetch(SB + q, { headers: { apikey: KEY, Authorization: 'Bearer ' + boss.access_token } }).then(x => x.json());
    if (Array.isArray(r) && r.length) return true;
    await new Promise(res => setTimeout(res, 300));
  }
  return false;
}
await cleanup();

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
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
  document.getElementById('office').src = app + 'kancelar/#/stavby';
  document.getElementById('mobile').src = app + '#/';
}, [APP]);
const mob = page.frameLocator('#mobile');
const off = page.frameLocator('#office');
const mobFrame = () => page.frames().find(f => f.url().startsWith(APP) && !f.url().includes('/kancelar/'));
const offFrame = () => page.frames().find(f => f.url().includes('/kancelar/'));
await mob.getByText('Wohnüberbauung Seefeld').first().waitFor({ timeout: 30000 });
await off.getByText('Spital Limmattal').first().waitFor({ timeout: 30000 });
await mobFrame().evaluate(() => { S.settings.lang = 'de'; save(); render(); });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);

// ---------- pomocníci ----------
const wait = ms => page.waitForTimeout(ms);
async function tap(loc, pause = 350) {
  const el = loc.first();
  const fid = String(loc).includes("'#office'") ? 'office' : 'mobile';
  await el.scrollIntoViewIfNeeded();
  await wait(120);
  // souřadnice v iframu → na Bühne (iframe je zmenšený transformací)
  const r = await el.evaluate(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await page.evaluate(([id, x, y]) => {
    const f = document.getElementById(id), b = f.getBoundingClientRect(), k = b.width / f.offsetWidth;
    STAGE.tap(b.left + x * k, b.top + y * k);
  }, [fid, r[0], r[1]]);
  await wait(220);
  // klik myší by do zmenšeného iframu netrefil → klik přímo na prvek
  await el.evaluate(e => { e.focus && e.focus(); e.click(); });
  await wait(pause);
}
async function typeIn(loc, text) {
  await tap(loc, 120);
  await loc.first().fill('');
  await loc.first().pressSequentially(text, { delay: 90 });
  await wait(200);
}
const stage = (fn, ...a) => page.evaluate(([f, args]) => STAGE[f](...args), [fn, a]);
const smoothScroll = (frame, y) => frame.evaluate(dy => window.scrollBy({ top: dy, behavior: 'smooth' }), y);
const highlight = (frame, test) => frame.evaluate(t => {
  const tr = [...document.querySelectorAll('tr')].find(r => r.textContent.includes(t));
  if (tr) { tr.style.transition = 'background .5s'; tr.style.background = '#FFE58A'; }
}, test);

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
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 2560, maxHeight: 1600, everyNthFrame: 1 });
mark('start');

// 1 · Baustellen – přehled staveb v kanceláři, izolatér otevře stavbu v mobilu
await wait(1400);
await tap(mob.locator('a', { hasText: 'Wohnüberbauung Seefeld' }), 1300);
await smoothScroll(mobFrame(), 240); await wait(1100);
await smoothScroll(mobFrame(), -240); await wait(500);
await tap(off.locator('tr[data-a="openSite"][data-id="demo_s_seefeld"] td:nth-child(2)'), 1200);

// 2 · Ausmass – izolatér přidá řádek, kancelář ho hned vidí a stáhne Excel
mark('ch2');
await tap(mob.getByText('Zeile hinzufügen'), 600);
await tap(mob.locator(`[data-a="rowSys"][data-v="${NEW.sys}"]`), 250);
await typeIn(mob.locator('#r-dim'), NEW.dim);
await typeIn(mob.locator('#r-meter'), NEW.meter);
await tap(mob.locator(`[data-a="rowMat"][data-v="${NEW.mat}"]`), 250);
for (let i = 0; i < 3; i++) await tap(mob.locator('[data-a="rowCnt"][data-k="b90"][data-d="1"]'), 150);
await tap(mob.locator('.foot [data-a="rowSave"]:not([data-next])'), 600);
await waitServer(`measure_rows?select=id&site_id=eq.${SITE}&dim=eq.${encodeURIComponent(NEW.dim)}&deleted=eq.false`);
await offFrame().evaluate(() => { location.hash = '#/prehled'; });
await wait(150);
await offFrame().evaluate(s => { location.hash = '#/stavba/' + s; }, SITE);
await off.getByText(NEW.dim).first().waitFor({ timeout: 15000 });
await wait(300);
await highlight(offFrame(), NEW.dim);
await wait(1300);
const dlP = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
await tap(off.locator('[data-a="exportSite"]'), 300);
const dl = await dlP;
await stage('dl', dl ? dl.suggestedFilename() : 'Ausmass.xlsx');
await wait(2000);

// 3 · Arbeitszeit – Standardtag v mobilu, kancelář vidí dnešní hodiny
mark('ch3');
await stage('cls', 'dl', 'out', true);
await tap(mob.locator('.hdr .iconbtn').first(), 600);
await tap(mob.locator('a[href="#/dochazka"]'), 900);
await tap(mob.locator('[data-a="stdDay"]'), 500);
await waitServer(`work_days?select=day&user_id=eq.${worker.user.id}&day=eq.${today}&deleted=eq.false&time_from=neq.`);
await tap(off.locator('#sidenav a[href="#/prehled"]'), 300);
await off.getByText('Heute bei der Arbeit').first().waitFor({ timeout: 15000 });
await wait(500);
await highlight(offFrame(), 'Marco Keller');
await smoothScroll(mobFrame(), 300);
await wait(2600);

// 4 · Brandschutz – Brandschutz-Baustelle v mobilu i v kanceláři, PDF
mark('ch4');
await tap(mob.locator('a[href="#/"]').last(), 800);
await tap(mob.locator('a', { hasText: 'Spital Limmattal' }), 1000);
await tap(off.locator('#sidenav a[href="#/stavby"]'), 700);
await tap(off.locator('tr[data-a="openSite"][data-id="demo_s_spital"] td:nth-child(2)'), 1000);
await smoothScroll(mobFrame(), 280); await wait(900);
await tap(off.locator('[data-a="pdfSite"]'), 800);
const pdfHtml = await offFrame().evaluate(() => {
  const f = document.getElementById('print-frame');
  return f && f.contentDocument ? f.contentDocument.documentElement.outerHTML : '';
});
if (pdfHtml) {
  await stage('pdf', pdfHtml);
  await wait(400);
  await stage('cls', 'sheet', 'out', false);
}
await wait(3200);
mark('end');

await cdp.send('Page.stopScreencast');
await wait(300);
fs.writeFileSync(path.join(OUT, 'times.json'), JSON.stringify({ times, marks }, null, 1));
await browser.close();
await cleanup();
const rel = k => (marks[k] - marks.start).toFixed(1);
console.log('Hotovo:', times.length, 'snímků, celkem', rel('end'), 's; kapitoly od:', rel('start'), rel('ch2'), rel('ch3'), rel('ch4'));
