// Průzkum obrazovek (screenshoty do out/explore) – pomůcka při ladění záznamu.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { DIR, APP, env, session, loggedContext } from './lib.mjs';

const E = env();
const out = path.join(DIR, 'out', 'explore');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });

const steps = process.argv.slice(2); // např. mob:#/ off:#/
for (const s of steps) {
  const [who, hash] = [s.slice(0, 3), s.slice(4)];
  const isOff = who === 'off';
  const sess = await session(isOff ? E.DEMO_BOSS_EMAIL : E.DEMO_WORKER_EMAIL, isOff ? E.DEMO_BOSS_PW : E.DEMO_WORKER_PW);
  const ctx = await loggedContext(browser, sess, isOff ? 'isolix.office.auth.v1' : 'isolix.auth.v1',
    isOff ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(APP + (isOff ? 'kancelar/' : '') + hash);
  await p.waitForTimeout(3000);
  if (!isOff) { await p.evaluate(() => { S.settings.lang = 'de'; save(); render(); }); await p.waitForTimeout(800); }
  const name = s.replace(/[^a-z0-9]+/gi, '_');
  await p.screenshot({ path: path.join(out, name + '.png') });
  fs.writeFileSync(path.join(out, name + '.html'), await p.content());
  console.log('ok', name);
  await ctx.close();
}
await browser.close();
