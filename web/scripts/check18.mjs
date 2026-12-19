import fs from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const b = await build({
  stdin: {
    contents:
      "export * from './src/desk/engine';export {standard} from './src/desk/combo';export {marketWins} from './src/lib/markets'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
});
const { standard, candidates, marketWins, generate } = await import(
  'data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64')
);
const input = JSON.parse(fs.readFileSync(process.argv[2] || 'rows.json')).filter(
  (x) => candidates(x.pre, x.at).length,
);
const test = input.filter((x) => x.day >= '2026-12-08');
const results = [],
  audit = [];
for (const [label, filter] of [
  ['Tek', () => true],
  ['MS', (l) => l.family === 'Maç sonucu'],
  ['KG', (l) => l.family === 'Karşılıklı gol'],
  ['2,5', (l) => l.market.endsWith('2.5')],
  ['1,5', (l) => l.market.endsWith('1.5')],
  ['3,5', (l) => l.market.endsWith('3.5')],
]) {
  for (const ver of ['REV17', 'REV18', 'Piyasa']) {
    const set = [];
    for (const x of test) {
      const all = candidates(x.pre, x.at, ver === 'REV18' ? '18' : false).filter(filter);
      const top = all.sort((a, b) => (ver === 'Piyasa' ? b.fair - a.fair : b.p - a.p))[0];
      if (!top) continue;
      const p = ver === 'Piyasa' ? top.fair : top.p,
        hit = Number(marketWins(top.market, ...x.ft));
      assert(p >= 0 && p <= 1);
      set.push({ hit, p, price: top.price, extra: top.archive18 != null });
      audit.push([
        x.day,
        label,
        ver,
        top.fixture,
        top.label,
        top.price,
        p,
        top.archive18 ?? '',
        x.ft.join('-'),
        hit,
        hit * top.price - 1,
      ]);
    }
    report(label, ver, set);
  }
}
function report(label, ver, set) {
  const n = set.length,
    net = set.reduce((v, x) => v + x.hit * x.price - 1, 0);
  results.push({
    label,
    ver,
    n,
    h: set.filter((x) => x.hit).length,
    extra: set.filter((x) => x.extra).length,
    net,
    roi: net / n,
    brier: set.reduce((v, x) => v + (x.p - x.hit) ** 2, 0) / n,
  });
}
for (const ver of ['REV17', 'REV18']) {
  const set = [];
  for (const day of new Set(test.map((x) => x.day))) {
    const daily = test.filter((x) => x.day === day);
    for (let t = 540; t < 1440; t += 15) {
      const now = Date.parse(day + 'T00:00:00+03:00') + t * 60000;
      const matches = daily.filter((x) => x.at <= now).map((x) => x.pre);
      if (matches.filter((m) => candidates(m, now).length).length < (t >= 1080 ? 3 : 6)) continue;
      const slips = generate(
        { matches, date: day },
        now,
        'karma',
        3,
        undefined,
        ver === 'REV18' ? '18' : false,
        standard,
      ).slips;
      for (const s of slips) {
        const score = (l) => daily.find((x) => x.pre.id === l.id).ft;
        const hit = Number(s.legs.every((l) => marketWins(l.market, ...score(l))));
        set.push({ hit, p: s.p, price: s.price, extra: s.legs.some((l) => l.archive18 != null) });
        audit.push([
          day,
          'Kupon',
          ver,
          s.legs.map((l) => l.fixture).join(' / '),
          s.legs.map((l) => l.label).join(' / '),
          s.price,
          s.p,
          '',
          s.legs.map((l) => score(l).join('-')).join(' / '),
          hit,
          hit * s.price - 1,
        ]);
      }
      break;
    }
  }
  report('Kupon', ver, set);
}
assert.equal(results[0].n, 141);
assert.equal(results[0].h, 112);
assert(Math.abs(results[0].net + 13.34) < 1e-6);
console.table(results);
fs.writeFileSync('src/desk/compare18.json', JSON.stringify(results));
fs.writeFileSync(
  process.argv[3] || 'OZBET_REV18_Denetim.csv',
  '\ufeff' +
    [
      ['Gün', 'Grup', 'Yöntem', 'Maç', 'Seçim', 'Oran', 'Olasılık', 'Arşiv P', 'Skor', 'Doğru', 'Sanal net'],
      ...audit,
    ]
      .map((r) =>
        r
          .map(
            (x) =>
              '"' +
              (typeof x === 'number' ? String(+x.toFixed(8)).replace('.', ',') : x.replaceAll('"', '""')) +
              '"',
          )
          .join(';'),
      )
      .join('\r\n'),
);
