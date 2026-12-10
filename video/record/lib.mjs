// Společné pomocníky pro záznam videa (demo firma, vymyšlená data).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIR = path.dirname(fileURLToPath(import.meta.url));
export const APP = process.env.ISOLIX_APP || 'https://app.isolix.ch/';
const SB_URL = 'https://siuwsxziurmncxjduswm.supabase.co';
const SB_KEY = 'sb_publishable_ztp-6cE8kflo0TbnWW3uSg_ERLRHLRi'; // veřejný klíč appky

export function env() {
  const f = path.join(DIR, 'demo.env');
  if (!fs.existsSync(f)) throw new Error('Chybí video/record/demo.env (přístupy demo firmy)');
  return Object.fromEntries(fs.readFileSync(f, 'utf8').split(/\r?\n/)
    .filter(l => /^\w+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
}

// přihlášení přes Auth API → session ve tvaru, jaký appka ukládá do localStorage
export async function session(email, password) {
  const r = await fetch(SB_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY },
    body: JSON.stringify({ email, password }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Přihlášení ' + email + ': ' + (j.msg || j.error_description || r.status));
  return {
    access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: Date.now() + (j.expires_in - 60) * 1000, user: { id: j.user.id, email: j.user.email },
  };
}

export async function rest(sess, method, pathQ, body) {
  const r = await fetch(SB_URL + '/rest/v1/' + pathQ, {
    method, headers: {
      apikey: SB_KEY, Authorization: 'Bearer ' + sess.access_token,
      'Content-Type': 'application/json', Prefer: 'return=minimal',
    }, body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(method + ' ' + pathQ + ': ' + r.status + ' ' + await r.text());
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// nový kontext prohlížeče, už přihlášený (session v localStorage před načtením appky)
export async function loggedContext(browser, sess, authKey, opts) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(([k, s, extra]) => {
    try {
      if (!localStorage.getItem(k)) localStorage.setItem(k, s);
      for (const [a, b] of Object.entries(extra || {})) localStorage.setItem(a, b);
    } catch (e) { /* nic */ }
  }, [authKey, JSON.stringify(sess), opts && opts.extraStorage]);
  return ctx;
}
