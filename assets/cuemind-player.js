/* CueMind player: <figure data-cuemind="line tee cross colours"> plays whole visits, <figure data-cuemind="positions"> compares one stroke. */
(() => {
const zh = document.documentElement.lang.startsWith('zh'), BASE = new URL('../cuemind/data/', document.currentScript.src);
const L = 3.569, W = 1.778, R = .02625, DT = 1 / 20, PAUSE = .55, SPEED = 2, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL = {cue: '#fbfaf2', yellow: '#f4cf2b', green: '#12a150', brown: '#8a5a33', blue: '#2468d8', pink: '#f59ab8', black: '#17181a', red: '#c9202a'};
const PK = {BL: [0, 0], BR: [0, W], ML: [L / 2, 0], MR: [L / 2, W], TL: [L, 0], TR: [L, W]};
const T = zh ? {
  drill: {line: '蛇彩', tee: 'T 字球形', cross: 'X 形球堆', colours: '黑球叫黄球清彩'}, ball: {yellow: '黄球', green: '绿球', brown: '咖啡球', blue: '蓝球', pink: '粉球', black: '黑球', red: '红球'},
  pot: (b, m) => `${b}进${m ? '中袋' : '底袋'}`, act: ['低杆', '定杆', '高杆'], side: ['左塞', '右塞'], sep: '，', shot: (a, b) => `第 ${a} / ${b} 杆`, end: {cleared: '清台', miss: '失误', 'no pot': '没有可进的球'},
  rest: '用架杆', play: '播放', pause: '暂停', prev: '上一杆', next: '下一杆', again: '再放一次', seek: '第几杆', table: '球台俯视图', score: '得分', wait: '正在载入…', fail: '没有载入成功，请刷新页面。', them: p => p, us: 'CueMind',
  who: {'Zhao Xintong': '赵心童', 'Zhang Anda': '张安达', 'Elliot Slessor': '斯莱瑟', 'Mark Allen': '马克·艾伦', 'Wu Yize': '吴宜泽', 'Jak Jones': '杰克·琼斯'}
} : {
  drill: {line: 'Line-up', tee: 'T', cross: 'X', colours: 'Colours'}, ball: {},
  pot: (b, m) => `${b[0].toUpperCase() + b.slice(1)} to the ${m ? 'middle' : 'corner'}`, act: ['draw', 'stun', 'follow'], side: ['left side', 'right side'], sep: ', ', shot: (a, b) => `Shot ${a} of ${b}`, end: {cleared: 'table cleared', miss: 'missed', 'no pot': 'no pot left on'},
  rest: 'with the rest', play: 'Play', pause: 'Pause', prev: 'Previous shot', next: 'Next shot', again: 'Play again', seek: 'Shot', table: 'The table from above', score: 'Points', wait: 'Loading…', fail: 'This did not load. Please refresh the page.', them: p => p, us: 'CueMind', who: {}
};
const kind = n => n === 'cue_ball' ? 'cue' : n.startsWith('red') ? 'red' : n;
const stroke = ([v, k, q]) => [`${v.toFixed(1)} m/s`, T.act[k < -.3 ? 0 : k < .3 ? 1 : 2], ...(Math.abs(q) < .1 ? [] : [T.side[q > 0 ? 1 : 0]])].join(T.sep);
const potText = s => T.pot(T.ball[kind(s.ball)] || kind(s.ball), s.pocket[0] === 'M');
const length = s => Math.max(...Object.values(s.track).map(p => p.length));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const load = f => fetch(new URL(f + '.json?v=3', BASE)).then(r => { if (!r.ok) throw Error(f); return r.json(); });

function draw(c, s, k, route) {                        // k: position in the track, in steps; null: before the stroke
  const g = c.getContext('2d'), w = c.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2), M = w * .032, K = (w - 2 * M) / L, h = W * K + 2 * M;
  if (!w) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const X = p => [M + (L - p[0]) * K, M + p[1] * K], disc = (p, r, f) => { g.beginPath(); g.arc(...X(p), r, 0, 7); g.fillStyle = f; g.fill(); };
  g.fillStyle = '#3b2416'; g.fillRect(0, 0, w, h);
  const felt = g.createRadialGradient(w / 2, h / 2, h * .1, w / 2, h / 2, w * .6); felt.addColorStop(0, '#1b7a47'); felt.addColorStop(1, '#0f5230');
  g.fillStyle = '#0c4327'; g.fillRect(M * .62, M * .62, w - M * 1.24, h - M * 1.24); g.fillStyle = felt; g.fillRect(M, M, L * K, W * K);
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(...X([L - .737, 0])); g.lineTo(...X([L - .737, W])); g.stroke();
  g.beginPath(); g.arc(...X([L - .737, W / 2]), .292 * K, Math.PI / 2, Math.PI * 1.5); g.stroke();
  for (const p in PK) disc(PK[p], .05 * K, '#07090a');
  g.beginPath(); g.arc(...X(PK[s.pocket]), .05 * K, 0, 7); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; g.stroke();
  const line = (P, col, lw, dash) => { g.beginPath(); let on = 0; for (const p of P) { if (!p) break; g[on++ ? 'lineTo' : 'moveTo'](...X(p)); } g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
  const at = (p, k) => { const i = Math.min(Math.floor(k), p.length - 1), a = p[i], b = p[i + 1]; return a && b ? [a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)] : a; };
  const lw = Math.max(1.6, w / 420), cue = s.track.cue_ball || [];
  if (route) { line(s.path, '#7bdcff', lw, [lw * 3.5, lw * 3]); line(cue, 'rgba(200,190,255,.4)', lw); }
  if (k !== null || route) for (const n in s.track) { const P = s.track[n], cut = k === null ? P : [...P.slice(0, Math.floor(k) + 1), at(P, k)]; line(cut, n === 'cue_ball' ? '#c8beff' : COL[kind(n)] + 'b0', n === 'cue_ball' ? lw * 1.25 : lw * .8); }
  const rim = Math.max(R * K, 3.4);
  for (const n in s.balls) {
    const P = s.track[n], p = k === null || !P ? s.balls[n] : at(P, k); if (!p) continue;
    const [x, y] = X(p); g.beginPath(); g.ellipse(x + rim * .3, y + rim * .45, rim, rim * .9, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();
    disc(p, rim, COL[kind(n)]); g.beginPath(); g.arc(x - rim * .32, y - rim * .36, rim * .24, 0, 7); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
  }
  if (k === null) { g.beginPath(); g.arc(...X(s.balls[s.ball]), rim * 1.75, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = lw; g.stroke(); }
}

function mount(root) {
  const names = root.dataset.cuemind.split(' '), compare = names[0] === 'positions', mini = root.hasAttribute('data-mini');
  const c = el('canvas'), tabs = el('div', 'cm-tabs'), bar = el('div', 'cm-bar'), info = el('p', 'cm-info', T.wait), score = el('p', 'cm-score'), ctl = el('div', 'cm-ctl');
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', T.table);
  const play = el('button', 'cm-play', T.play), prev = el('button', '', '‹'), next = el('button', '', '›'), seek = el('input');
  for (const [b, t] of [[prev, T.prev], [next, T.next]]) { b.setAttribute('aria-label', t); b.title = t; }
  seek.type = 'range'; seek.min = 1; seek.step = 1; seek.setAttribute('aria-label', T.seek);
  if (compare) ctl.append(play); else ctl.append(prev, play, next, seek);
  bar.append(info, score); root.append(...(mini ? [c, bar, ...(still ? [ctl] : [])] : [tabs, c, bar, ctl]));
  let shots = [], end = '', i = 0, k = null, wait = 0, on = false, seen = false, last = 0, raf = 0, job = 0;
  const total = n => shots.slice(0, n).reduce((a, s) => a + s.won, 0);
  function show() {
    const s = shots[i]; if (!s) return;
    const done = k !== null && k >= length(s) - 1, fin = done && i === shots.length - 1;
    draw(c, s, k, compare);
    if (compare) {
      const who = T.them(T.who[s.player] || s.player);
      info.replaceChildren(el('b', '', potText(s)), key('them', `${who} · ${stroke(s.played)}`), key('us', `${T.us} · ${stroke(s.act)}`));
    } else {
      info.replaceChildren(el('b', '', potText(s)), el('span', '', stroke(s.act) + (s.rest >= .5 ? T.sep + T.rest : '')), el('span', 'cm-dim', T.shot(i + 1, shots.length) + (fin ? ` · ${T.end[end]}` : '')));
      score.replaceChildren(el('b', '', String(total(done ? i + 1 : i))), el('span', '', T.score)); seek.value = i + 1;
    }
    play.textContent = on ? T.pause : fin ? T.again : T.play;
  }
  const key = (cls, t) => { const e = el('span', 'cm-key ' + cls); e.append(el('i'), t); return e; };
  function tick(now) {
    raf = 0; if (!on || !seen) return;
    const dt = Math.min((now - last) / 1000, .5); last = now;
    if (wait > 0) wait -= dt;
    else if (k === null) k = 0;
    else {
      k += dt * SPEED / DT; const n = length(shots[i]) - 1;
      if (k >= n) {
        k = n;
        if (i < shots.length - 1 && !compare) { show(); i++; k = null; wait = PAUSE; }
        else if (mini) { show(); i = 0; k = null; wait = 3; run(); return; }
        else { on = false; show(); return; }
      }
    }
    show(); run();
  }
  const run = () => { if (!raf && on && seen) { last = performance.now(); raf = requestAnimationFrame(t => { tick(t); }); } };
  function go(n, start) { i = Math.max(0, Math.min(shots.length - 1, n)); k = null; wait = PAUSE; on = start; show(); run(); }
  const press = b => tabs.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  async function open(name, b, start) {
    const me = ++job; press(b);
    try { const d = await load(name); if (me !== job) return; shots = d.shots; end = d.end; seek.max = shots.length; go(0, start); } catch { if (me === job) info.textContent = T.fail; }
  }
  play.onclick = () => { const over = k !== null && k >= length(shots[i]) - 1; if (on) { on = false; show(); } else if (over) go(compare ? i : i === shots.length - 1 ? 0 : i + 1, true); else { on = true; show(); run(); } };
  prev.onclick = () => go(i - 1, false); next.onclick = () => go(i + 1, false); seek.oninput = () => go(seek.value - 1, false);
  const auto = !still;
  let begun = false;
  new IntersectionObserver(async es => {
    seen = es.at(-1).isIntersecting; if (!seen) return;
    if (begun) return run(); begun = true;
    if (!compare) {
      for (const n of names) { const b = el('button', '', T.drill[n]); b.onclick = () => open(n, b, auto); tabs.append(b); }
      open(names[0], tabs.firstChild, auto);
    } else try {
      shots = await load('positions');
      shots.forEach((s, n) => { const b = el('button', '', T.who[s.player] || s.player); b.onclick = () => { press(b); go(n, auto); }; tabs.append(b); });
      press(tabs.firstChild); go(0, auto);
    } catch { info.textContent = T.fail; }
  }, {rootMargin: '80px'}).observe(root);
  new ResizeObserver(show).observe(c);
}
document.querySelectorAll('[data-cuemind]').forEach(mount);
})();
