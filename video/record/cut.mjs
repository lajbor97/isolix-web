// Střih: out/frames (z record.mjs) → ../hero-de.mp4, ../hero-de.webm, ../hero-poster.jpg
// Potřebuje ffmpeg (winget install Gyan.FFmpeg). Cesta: proměnná FFMPEG, jinak „ffmpeg“ v PATH.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DIR } from './lib.mjs';

const FF = process.env.FFMPEG || 'ffmpeg';
const FR = path.join(DIR, 'out', 'frames');
const VID = path.join(DIR, '..');
const { times, marks } = JSON.parse(fs.readFileSync(path.join(FR, 'times.json'), 'utf8'));
const end = marks.end;

// concat se skutečnými délkami snímků (screencast posílá jen změny)
let list = '';
for (let i = 0; i < times.length; i++) {
  const [name, t] = times[i];
  const next = i + 1 < times.length ? times[i + 1][1] : end;
  list += `file '${name}'\nduration ${Math.max(0.001, next - t).toFixed(4)}\n`;
}
list += `file '${times[times.length - 1][0]}'\n`;
fs.writeFileSync(path.join(FR, 'list.txt'), list);
const dur = end - times[0][1];

const vf = `scale=1280:800:flags=lanczos,fps=30,fade=t=out:st=${(dur - 0.5).toFixed(2)}:d=0.5:color=0x1A1A1A,format=yuv420p`;
const run = args => execFileSync(FF, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit', cwd: FR });
const inp = ['-f', 'concat', '-safe', '0', '-i', 'list.txt'];

run([...inp, '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', process.env.CRF || '27',
  '-profile:v', 'high', '-movflags', '+faststart', '-t', dur.toFixed(2), path.join(VID, 'hero-de.mp4')]);
run([...inp, '-vf', vf, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', process.env.CRF_WEBM || '40', '-row-mt', '1',
  '-deadline', 'good', '-cpu-used', '2', '-t', dur.toFixed(2), path.join(VID, 'hero-de.webm')]);

// poster: kapitola 2 (vyplněný řádek Ausmass)
const tPoster = (marks.ch3 - 0.6) - times[0][1];
let pf = times[0][0];
for (const [n, t] of times) if (t - times[0][1] <= tPoster) pf = n;
run(['-i', pf, '-vf', 'scale=1280:800:flags=lanczos', '-q:v', '4', path.join(VID, 'hero-poster.jpg')]);

for (const f of ['hero-de.mp4', 'hero-de.webm', 'hero-poster.jpg']) {
  console.log(f, (fs.statSync(path.join(VID, f)).size / 1048576).toFixed(2), 'MB');
}
console.log('délka', dur.toFixed(1), 's');
