import fs from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const b = await build({
  stdin: {
    contents:
      "export * from './src/desk/engine';export * from './src/desk/combo';export {marketWins} from './src/lib/markets'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
});
const { generate, unique, marketWins, standard, trials, combinations, select, candidates } = await import(
  'data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64')
);
const input = JSON.parse(fs.readFileSync('rows.json')).filter((x) => candidates(x.pre, x.at).length);
const keys = [
  ...trials.map((x) => x[0]),
  'REV14 ikili 4+',
  'REV14 ikili 3+',
  'REV16 üçlü',
  'REV16 dörtlü',
  'REV16 tekrarsız',
];
const sets = keys.map(() => []),
  log = [],
  dates = [];
for (const day of [...new Set(input.map((x) => x.day))]) {
  const daily = input.filter((x) => x.day === day);
  for (let t = 9 * 60; t < 24 * 60; t += 15) {
    const now = Date.parse(day + 'T00:00:00+03:00') + t * 60000;
    const matches = unique(daily.filter((x) => x.at <= now).map((x) => x.pre));
    const pool = matches.map((m) => candidates(m, now)).filter((g) => g.length);
    if (pool.length < (t >= 1080 ? 3 : 6)) continue;
    dates.push(day);
    const rows = combinations(pool, 3, 100, false, now, 0);
    const make = (legs, price) => ({ legs, price, p: legs.reduce((v, l) => v * l.p, 1) });
    for (const [i, name] of keys.entries()) {
      const j = i - trials.length;
      const slips =
        j < 0
          ? select(rows, { ...standard, trial: i }, make)
          : j < 2
            ? generate({ matches, date: day }, now, 'karma', 4 - j).slips
            : select(
                rows.filter((r) => j === 4 || r.legs.length === j + 1),
                { ...standard, reuse: j === 4 ? 1 : 2 },
                make,
              );
      if (!i)
        assert.deepEqual(
          slips.map((x) => x.price),
          generate({ matches, date: day }, now, 'karma', 3, undefined, false, standard).slips.map(
            (x) => x.price,
          ),
        );
      for (const [idx, s] of slips.entries()) {
        if (j < 0 || j >= 2) {
          assert(
            [3, 4].includes(s.legs.length) &&
              s.price >= 3 &&
              new Set(s.legs.map((l) => l.id)).size === s.legs.length,
          );
          assert(
            slips
              .slice(0, idx)
              .every((a) => a.legs.filter((l) => s.legs.some((x) => x.id === l.id)).length <= 1),
          );
          assert(
            s.legs.every((l) =>
              slips
                .flatMap((x) => x.legs)
                .filter((x) => x.id === l.id)
                .every((x) => x.market === l.market),
            ),
          );
        }
        const ft = (l) => daily.find((x) => x.pre.id === l.id).ft;
        const hit = s.legs.every((l) => marketWins(l.market, ...ft(l)));
        sets[i].push({ day, hit, net: hit ? s.price - 1 : -1, price: s.price, p: s.p });
        log.push([
          day,
          Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'),
          i + 1,
          name,
          idx + 1,
          s.legs.length,
          s.price,
          s.p,
          Number(hit),
          hit ? s.price - 1 : -1,
          ...s.legs.map((l) => l.fixture + ' • ' + l.label + ' @' + l.price + ' (' + ft(l).join('-') + ')'),
        ]);
      }
    }
    break;
  }
}
const split = '2026-12-08';
function score(a) {
  let loss = 0,
    worst = 0,
    peak = 0,
    dd = 0,
    net = 0;
  for (const x of a) {
    net += x.net;
    peak = Math.max(peak, net);
    dd = Math.max(dd, peak - net);
    loss = x.hit ? 0 : loss + 1;
    worst = Math.max(loss, worst);
  }
  const n = a.length,
    h = a.filter((x) => x.hit).length;
  return [
    new Set(a.map((x) => x.day)).size,
    n,
    h,
    n ? (100 * h) / n : '',
    net,
    n ? (100 * net) / n : '',
    worst,
    dd,
    n ? a.reduce((s, x) => s + x.price, 0) / n : '',
    n ? a.reduce((s, x) => s + (x.p - Number(x.hit)) ** 2, 0) / n : '',
  ];
}
const dev = sets.map((a) => score(a.filter((x) => x.day < split)));
const eligible = dev
  .map((a, i) => ({ i, a }))
  .filter((x) => x.i < trials.length && x.a[0] >= 10 && x.a[1] >= 25);
const pick = eligible.sort((a, b) => b.a[5] - a.a[5] || a.i - b.i)[0]?.i;
const summary = sets.map((a, i) => [
  i + 1,
  keys[i],
  ...dev[i],
  ...score(a.filter((x) => x.day >= split)),
  ...score(a),
]);
const header = [
  'Gün',
  'Kupon',
  'Doğru',
  'İsabet %',
  'Net',
  'Getiri %',
  'Kayıp serisi',
  'Azami düşüş',
  'Ort. oran',
  'Brier',
];
function save(file, rows) {
  fs.writeFileSync(
    file,
    '\ufeff' +
      rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                (typeof v === 'number' ? String(+v.toFixed(8)).replace('.', ',') : v.replace(/"/g, '""')) +
                '"',
            )
            .join(';'),
        )
        .join('\r\n'),
  );
}
save('oz16.csv', [
  ['No', 'Kural', ...['Geliştirme', 'Kontrol', 'Tümü'].flatMap((x) => header.map((h) => x + ' ' + h))],
  ...summary,
]);
save('audit16.csv', [
  [
    'Gün',
    'TSİ',
    'No',
    'Kural',
    'Sıra',
    'Maç',
    'Oran',
    'Tahmin',
    'Doğru',
    'Net',
    'Seçim 1',
    'Seçim 2',
    'Seçim 3',
    'Seçim 4',
  ],
  ...log,
]);
console.log(
  input.length,
  dates,
  trials.length,
  eligible.length,
  pick,
  log.length,
  dev.filter((x) => x[1]).length,
);
for (const i of new Set([0, pick, 20, 21, 56, 60, 61, 62, 63, 64]))
  if (i != null) console.log(summary[i].map((x) => (typeof x === 'number' ? +x.toFixed(3) : x)).join('|'));
fs.writeFileSync(
  'src/desk/study16.json',
  JSON.stringify(
    summary
      .slice(0, 60)
      .map((r) =>
        [r[3], r[4], r[6], r[13], r[14], r[16], r[23], r[24], r[26], r[28]].map((x) => +x.toFixed(3)),
      ),
  ),
);
