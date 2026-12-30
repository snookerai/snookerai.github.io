// Chinese heading font: Noto Serif SC Bold (SIL Open Font License), cut down to the characters the headings use.
//   node tools/fonts.mjs    fetch it again after new heading characters appear (tools/build.mjs says when)
// Headings are short texts without a full stop, so every short translation is covered, plus the Real2Sim viewer's strings.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'assets/fonts');
const FILE = 'noto-serif-sc-700-headings', han = s => s.match(/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/g) || [];

export async function needed() {
  const set = new Set();
  for (const f of fs.readdirSync(path.join(ROOT, 'i18n'))) for (const v of Object.values((await import(pathToFileURL(path.join(ROOT, 'i18n', f)))).default)) if (v.length <= 40 && !v.includes('。')) han(v).forEach(c => set.add(c));
  const viewer = fs.readFileSync(path.join(ROOT, 'real2sim/index.html'), 'utf8').match(/title: \(i, n\)[^\n]*/)[0];
  han(viewer).forEach(c => set.add(c));
  return set;
}
export async function missing() {
  const f = path.join(DIR, FILE + '.txt'), have = new Set(fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
  return [...await needed()].filter(c => !have.has(c));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const chars = [...await needed()].sort().join('');
  const q = new URLSearchParams({family: 'Noto Serif SC:wght@700', text: chars});
  const css = await (await fetch('https://fonts.googleapis.com/css2?' + q, {headers: {'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'}})).text();
  const urls = [...css.matchAll(/url\((https:[^)]+)\) format\('woff2'\)/g)].map(m => m[1]);
  if (urls.length !== 1) throw Error(`expected one font file, got ${urls.length}:\n${css.slice(0, 600)}`);
  const buf = Buffer.from(await (await fetch(urls[0])).arrayBuffer());
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw Error('not a woff2 file');
  fs.writeFileSync(path.join(DIR, FILE + '.woff2'), buf); fs.writeFileSync(path.join(DIR, FILE + '.txt'), chars);
  console.log(`${[...chars].length} characters, ${Math.round(buf.length / 1024)} KB`);
}
