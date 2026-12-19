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
const input = JSON.parse(fs.readFileSync(process.env.ROWS17 || 'rows.json')).filter(
  (x) => candidates(x.pre, x.at).length,
);
const log = [];
for (const day of [...new Set(input.map((x) => x.day))]) {
  const daily = input.filter((x) => x.day === day);
  for (let t = 9 * 60; t < 24 * 60; t += 15) {
    const now = Date.parse(day + 'T00:00:00+03:00') + t * 60000;
    const matches = unique(daily.filter((x) => x.at <= now).map((x) => x.pre));
    const pool = matches.map((m) => candidates(m, now)).filter((g) => g.length);
    if (pool.length < (t >= 1080 ? 3 : 6)) continue;
    const rows = combinations(pool, 1, 100, false, now, 0);
    const make = (legs, price) => ({ legs, price, p: legs.reduce((v, l) => v * l.p, 1) });
    const ft = (l) => daily.find((x) => x.pre.id === l.id).ft;
    for (const guarded of [false, true])
      for (const floor of [1, 2, 3, 4]) {
        const slips = select(
          rows.filter((r) => r.price >= floor),
          { ...standard, guarded },
          make,
        );
        if (floor === 3)
          assert.deepEqual(
            slips.map((s) => s.price),
            generate({ date: day, matches }, now, 'karma', 3, undefined, false, {
              ...standard,
              guarded,
            }).slips.map((x) => x.price),
          );
        for (const s of slips) {
          const hit = s.legs.every((l) => marketWins(l.market, ...ft(l)));
          const price = s.price,
            ps = s.legs.map((l) => l.p),
            n = ps.length;
          const lower = Math.max(0, ps.reduce((a, b) => a + b, 0) - (n - 1)),
            upper = Math.min(...ps);
          assert(lower <= s.p + 1e-8 && upper >= s.p - 1e-8);
          if (guarded) assert(new Set(s.legs.map((l) => l.league)).size === n);
          log.push({
            day,
            t,
            guarded,
            floor,
            n,
            price,
            p: s.p,
            lower,
            upper,
            hit: +hit,
            net: hit ? price - 1 : -1,
            legs: s.legs.map(
              (l) => l.fixture + ' • ' + l.label + ' @' + l.price + ' (' + ft(l).join('-') + ')',
            ),
          });
        }
      }
    break;
  }
}
fs.writeFileSync(process.env.LOG17 || 'coupons17.json', JSON.stringify(log));
if (process.env.OZBET_DATA_DIR) {
  const day = JSON.parse(fs.readFileSync(process.env.OZBET_DATA_DIR + '/2026-12-19.json'));
  for (let mode of ['karma', 'gol'])
    for (let size of [0, 3, 4])
      console.log(
        mode,
        size,
        generate(day, Date.parse('2026-12-19T20:33:00+03:00'), mode, 3, undefined, false, {
          ...standard,
          size,
          guarded: true,
        }).slips.length,
      );
}
