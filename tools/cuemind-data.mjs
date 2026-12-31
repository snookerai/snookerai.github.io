// Demo data for the CueMind player, cut out of the comparison data of the cuemind repo.
//   node tools/cuemind-data.mjs <cuemind repo>/docs/data
// Drills: the first of 48 tries of CueMind choosing its own balls, whatever its result. Positions: from test matches.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../cuemind/data'), SRC = process.argv[2];
const read = f => JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
const PICK = [['Zhao Xintong', 'pink', 'BR', 11], ['Wu Yize', 'pink', 'BL', 3], ['Zhang Anda', 'blue', 'ML', 20], ['Mark Allen', 'blue', 'ML', 16], ['Jak Jones', 'black', 'BL', 14]];
const BY = 'taught';                                      // the self-taught version
const Q = read('drills.json'), G = read('compare.json'), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
fs.mkdirSync(OUT, {recursive: true});
for (const k of ['line', 'tee', 'cross', 'colours']) {
  const d = Q[k][BY], total = d.run.reduce((a, s) => a + s.won, 0);
  if (total !== d.pts[0]) throw Error(`${k}: the shown run scores ${total}, the first try ${d.pts[0]}`);
  fs.writeFileSync(path.join(OUT, k + '.json'), JSON.stringify({end: d.end[0], shots: d.run}));
  console.log(k, 'shown', total, d.end[0], '| mean', mean(d.pts).toFixed(1), 'of', d.most, '| cleared', d.end.filter(e => e === 'cleared').length, 'of', d.end.length);
}
fs.writeFileSync(path.join(OUT, 'positions.json'), JSON.stringify(PICK.map(([player, ball, pocket, n]) => {
  const g = G.filter(g => g.player === player && g.ball === ball && g.pocket === pocket && Object.keys(g.balls).length === n);
  if (g.length !== 1) throw Error(player);
  const s = m => g[0].shots.find(s => s.m === m);
  if (s(BY).ball !== ball || s(BY).pocket !== pocket) throw Error(player + ': not the same pot');
  return {player, ball, pocket, balls: g[0].balls, path: g[0].path, played: s('player').act, act: s(BY).act, track: s(BY).track};
})));
