// Builds the Chinese pages, and the snookerai.cn site, from the English pages.
//
//   node tools/build.mjs          write zh/ (committed; GitHub Pages serves English at /, Chinese at /zh/)
//   node tools/build.mjs --cn     also write dist-cn/ (snookerai.cn: Chinese at /, English at /en/, filing numbers)
//   node tools/build.mjs --todo   list the English text that has no Chinese yet
//
// The English pages are the only source of markup and numbers. i18n/<page>.mjs maps English text to Chinese.
// The build stops if any English text is missing from the map, so the two languages cannot drift apart.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {missing as missingGlyphs} from './fonts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = {home: '', real2sim: 'real2sim/', cuedynamic: 'cuedynamic/', cuemind: 'cuemind/', snookerbench: 'snookerbench/'};
const PATHS = new Set(Object.values(PAGES).map(p => '/' + p));
const SITES = {
  github: {origin: 'https://snookerai.github.io', prefix: {en: '/', zh: '/zh/'}},
  cn: {origin: 'https://snookerai.cn', prefix: {en: '/en/', zh: '/'}},
};
const NAME = '斯诺克智能研究';
const BEIAN = '<span class="beian">' + NAME + ' · <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">浙ICP备2026080753号-3</a> · <a href="https://beian.mps.gov.cn/#/query/webSearch?code=33010602015347" target="_blank" rel="noopener noreferrer"><img src="/assets/gongan-beian-icon.png" alt="" width="16" height="17">浙公网安备33010602015347号</a></span>';

// ---- translation ----
const OPAQUE = /^(?:<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<pre[\s\S]*?<\/pre>)/;
const INLINE = /^<\/?(?:sub|sup|br)\b[^>]*>/;
const TEXT_ATTR = /\b(alt|aria-label|title|content)="([^"]*)"/g;
const norm = s => s.replace(/\s+/g, ' ').trim();
const wordy = s => /[A-Za-z]{2}/.test(s.replace(/<[^>]*>|&\w+;/g, ''));

function translate(html, map, keep, missing, used) {
  const look = s => {
    const k = norm(s);
    if (Object.hasOwn(map, k)) { used.add(k); return map[k]; }
    if (wordy(k) && !keep.some(r => r.test(k))) missing.add(k);
    return null;
  };
  const text = s => {
    const t = look(s);
    return t === null ? s : s.match(/^\s*/)[0] + t + s.match(/\s*$/)[0];
  };
  const tag = s => s.replace(TEXT_ATTR, (m, a, v) => {
    if (a === 'content' && !/(?:name="(?:description|claude:search)"|property="og:(?:title|description)")/.test(s)) return m;
    const t = look(v); return t === null ? m : `${a}="${t.replace(/"/g, '&quot;')}"`;
  });
  let out = '', run = '', i = 0;
  const flush = () => { if (run) out += text(run); run = ''; };
  while (i < html.length) {
    const rest = html.slice(i);
    if (html[i] !== '<') { const j = html.indexOf('<', i), e = j < 0 ? html.length : j; run += html.slice(i, e); i = e; continue; }
    const inline = rest.match(INLINE);
    if (inline) { run += inline[0]; i += inline[0].length; continue; }
    flush();
    const m = rest.match(OPAQUE) || rest.match(/^<[^>]*>/);
    out += rest.match(OPAQUE) ? m[0] : tag(m[0]); i += m[0].length;
  }
  flush();
  return out;
}

// ---- links, head and per-site parts ----
function finish(html, page, lang, site) {
  const {origin, prefix} = SITES[site], dir = '/' + PAGES[page];
  const abs = u => {
    if (/^(?:[a-z]+:|#|\/\/)/i.test(u)) return u;
    const r = new URL(u, 'http://x' + dir);
    if (r.pathname.startsWith('/zh/') && PATHS.has(r.pathname.slice(3))) return u;          // the language switch, set below
    return PATHS.has(r.pathname) ? prefix[lang] + r.pathname.slice(1) + r.hash : r.pathname + r.search + r.hash;
  };
  const url = l => origin + prefix[l] + PAGES[page], other = lang === 'zh' ? 'en' : 'zh';
  if (lang === 'zh') html = html.replace(/<link rel="stylesheet" href="[^"]*fonts\.css[^"]*">/, m => `<link rel="preload" href="/assets/fonts/noto-serif-sc-700-headings.woff2?v=7" as="font" type="font/woff2" crossorigin>\n${m}`);
  html = html.replace(/<!--beian-->/g, site === 'cn' ? BEIAN + ' · ' : '')
    .replace(/<!--zh:([\s\S]*?)-->/g, lang === 'zh' ? '$1' : '')
    .replace(/cuemind-(plan|plan-home|tee)-en\./g, `cuemind-$1-${lang}.`)          // the film has its words in the picture
    .replace(/(why-p3-voiced|snookerbench-intro)-en\./g, `$1-${lang}.`)
    .replace(/(<[^>]*?\s(?:href|src|poster)=")([^"]*)"/g, (m, a, u) => a + abs(u) + '"');
  // two attributes of one tag (src + poster) need a second pass
  html = html.replace(/(\sposter=")([^"]*)"/g, (m, a, u) => a + abs(u) + '"').replace(/(<video[^>]*?\ssrc=")([^"]*)"/g, (m, a, u) => a + abs(u) + '"');
  html = html.replace(/<a class="lang"[^>]*>[^<]*<\/a>/, `<a class="lang" data-lang href="${prefix[other]}${PAGES[page]}" hreflang="${other === 'zh' ? 'zh-CN' : 'en'}" lang="${other === 'zh' ? 'zh-CN' : 'en'}">${other === 'zh' ? '中文' : 'English'}</a>`)
    .replace('<html lang="en">', `<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url(lang)}`)
    .replace(/(<meta property="og:image" content=")https:\/\/[^/]+/, `$1${origin}`)
    .replace(/<link rel="(?:canonical|alternate)"[^>]*>\n?/g, '')
    .replace('</title>', `</title>\n${links(page, lang, site)}`);
  if (site === 'cn') html = html.replace('<title>', `<title>${lang === 'zh' ? NAME + ' · ' : ''}`).replace('</title>', `</title>\n<meta property="og:site_name" content="${NAME} · SnookerAI">`);
  return html;
}
function links(page, lang, site) {
  const {origin, prefix} = SITES[site], u = l => origin + prefix[l] + PAGES[page];
  return `<link rel="canonical" href="${u(lang)}">\n<link rel="alternate" hreflang="en" href="${u('en')}">\n<link rel="alternate" hreflang="zh-CN" href="${u('zh')}">\n<link rel="alternate" hreflang="x-default" href="${u(site === 'cn' ? 'zh' : 'en')}">`;
}
const write = (f, s) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, s); };

// ---- run ----
const cn = process.argv.includes('--cn'), todo = process.argv.includes('--todo');
const load = async n => { const f = path.join(ROOT, 'i18n', n + '.mjs'); return fs.existsSync(f) ? import(pathToFileURL(f)) : {default: {}, keep: []}; };
const common = await load('common'), out = {}; let bad = 0;
const usedCommon = new Set();
for (const page of Object.keys(PAGES)) {
  const own = await load(page), src = fs.readFileSync(path.join(ROOT, PAGES[page], 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const missing = new Set(), used = new Set();
  const zh = translate(src, {...common.default, ...own.default}, [...(common.keep || []), ...(own.keep || [])], missing, used);
  used.forEach(k => usedCommon.add(k));
  if (missing.size) { bad += missing.size; console.error(`\n## ${page}: ${missing.size} without Chinese`); for (const k of missing) console.error(todo ? JSON.stringify(k) : '  ' + k.slice(0, 110)); }
  for (const k of Object.keys(own.default)) if (!used.has(k)) { bad++; console.error(`## ${page}: no longer on the page: ${k.slice(0, 110)}`); }
  out[page] = {src, zh};
}
if (todo) process.exit(0);
const glyphs = await missingGlyphs();
if (glyphs.length) { bad++; console.error(`## heading font lacks: ${glyphs.join('')}\n   run: node tools/fonts.mjs`); }
if (bad) { console.error(`\nNot built: ${bad} text problem(s).`); process.exit(1); }

for (const [page, {src, zh}] of Object.entries(out)) {
  write(path.join(ROOT, 'zh', PAGES[page], 'index.html'), finish(zh, page, 'zh', 'github'));
  // the English source only gets its canonical/alternate links refreshed
  const tidy = src.replace(/<link rel="(?:canonical|alternate)"[^>]*>\n?/g, '').replace('</title>', () => `</title>\n${links(page, 'en', 'github')}`);
  if (tidy !== src) fs.writeFileSync(path.join(ROOT, PAGES[page], 'index.html'), tidy);
}
console.log('zh/ written');

if (cn) {
  const D = path.join(ROOT, 'dist-cn');
  fs.rmSync(D, {recursive: true, force: true});
  for (const d of ['assets', ...Object.values(PAGES).filter(Boolean)]) fs.cpSync(path.join(ROOT, d), path.join(D, d), {recursive: true, filter: f => path.basename(f) !== 'index.html'});
  for (const [page, {src, zh}] of Object.entries(out)) {
    write(path.join(D, PAGES[page], 'index.html'), finish(zh, page, 'zh', 'cn'));
    write(path.join(D, 'en', PAGES[page], 'index.html'), finish(src, page, 'en', 'cn'));
  }
  console.log('dist-cn/ written');
}
