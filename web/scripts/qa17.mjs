// npm ci, node scripts/rev15/extract.mjs, node scripts/qa17.mjs [rows.json]
// Only archive data is scored. Corrupted copies are used solely as fault probes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const bundle = await build({
  stdin: {
    contents: ['desk/engine', 'desk/metrics', 'desk/calibrate', 'lib/markets', 'lib/data']
      .map((f) => "export * from './src/" + f + "'")
      .join(';'),
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const api = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
const {
  candidates,
  groups,
  timeTR,
  design,
  predict,
  settle,
  generate,
  marketWins,
  points,
  report,
  loadJson,
} = api;
const raw = JSON.parse(fs.readFileSync(process.argv[2] || 'rows.json', 'utf8'));
const rows = raw.filter((x) => candidates(x.pre, x.at).length > 0);
let tests = 0;
function test(name, pass) {
  assert.ok(pass, name);
  tests++;
  console.log('OK', name);
}
test('Örneklem boş değil', rows.length > 0);
const all = (f) => rows.every(f);
for (const prop of ['id', 'code'])
  test('Tekil ' + prop, new Set(rows.map((x) => x.pre[prop])).size === rows.length);
test(
  'Tekil eşleşme',
  new Set(rows.map((x) => x.pre.kickoff + '|' + api.folded(api.title(x.pre)))).size === rows.length,
);
test(
  'Kayıt başlama öncesi',
  all((x) => x.at < Date.parse(x.pre.kickoff) && !x.pre.result && x.pre.status === 'scheduled'),
);
test(
  'Fikstür, oran, model zamanları',
  all((x) => ['fixture', 'odds', 'model'].every((k) => Date.parse(x.pre.provenance[k].t) <= x.at)),
);
test(
  'Oran geçmişi',
  all((x) => !x.pre.odds_history?.some((h) => !(Date.parse(h.t) <= x.at))),
);
test(
  'İstatistik zamanı',
  all((x) => !x.pre.stats || Date.parse(x.pre.provenance.stats.t) <= x.at),
);
test(
  'TSİ tarihi',
  all((x) => timeTR(Date.parse(x.pre.kickoff)) === x.day),
);
test(
  'TSİ gün geçişi',
  timeTR(Date.parse('2026-12-19T20:59:59Z')) === '2026-12-19' &&
    timeTR(Date.parse('2026-12-19T21:00Z')) === '2026-12-20',
);
const list = Object.values(groups),
  prob = (p) => Number.isFinite(p) && p >= 0 && p <= 1;
let maxError = 0,
  valid = 0;
for (const x of rows)
  for (const keys of list) {
    const d = design(x.pre, keys, x.at);
    if (!d) continue;
    valid++;
    for (const v of [d.fair, predict(d)]) {
      assert.ok(v.every(prob));
      maxError = Math.max(maxError, Math.abs(v.reduce((s, p) => s + p, 0) - 1));
    }
  }
test('Tam pazar normalizasyonu', valid > 0 && maxError < 1e-12);
test(
  'Gerçek skor için tek doğru sonuç',
  all((x) => list.every((keys) => keys.filter((k) => marketWins(k, ...x.ft)).length === 1)),
);
test(
  'Revizyon etiketleri',
  all((x) =>
    candidates(x.pre, x.at).every((l) => !l.rev15 && Math.abs(l.p - (l.model + l.fair) / 2) < 1e-12),
  ),
);
test(
  'Tekli sonuç mutabakatı',
  all((x) =>
    candidates(x.pre, x.at).every(
      (l) =>
        settle({ legs: [l], saved: x.at }, [{ ...x.pre, status: 'finished', result: { ft: x.ft } }]) ===
        (marketWins(l.market, ...x.ft) ? 'Kazandı' : 'Kaybetti'),
    ),
  ),
);
const { day, at, pre, ft } = rows[0],
  ko = Date.parse(pre.kickoff),
  leg = candidates(pre, at)[0],
  s = { legs: [leg], saved: at },
  m = { ...pre, status: 'finished', result: { ft } };
for (const status of ['cancelled', 'postponed', 'finished', 'live'])
  test('Seçim engeli ' + status, !candidates({ ...pre, status }, at).length);
for (const [name, obj] of Object.entries({
  oran: { odds: null },
  model: { model: null },
  kaynak: { provenance: {} },
  zaman: { kickoff: '?' },
  takım: { identity_conflict: true },
  skor: { score_conflict: true },
  piyasa: { model: { ...pre.model, source: 'piyasa' } },
}))
  test('Eksik veya hatalı ' + name, !candidates({ ...pre, ...obj }, at).length);
for (const v of [-1, 0, 1, NaN, Infinity])
  test(
    'Geçersiz oran ' + v,
    !candidates({ ...pre, odds: { ...pre.odds, [leg.market]: v } }, at).some((l) => l.market === leg.market),
  );
test('Başlama anı', !candidates(pre, ko).length);
for (const diff of [1, -21600001])
  test(
    'Oran yaşı ' + diff,
    !candidates(
      { ...pre, provenance: { ...pre.provenance, odds: { t: new Date(at + diff).toISOString() } } },
      at,
    ).length,
  );
test('Çift kayıt', generate({ date: day, matches: [pre, pre] }, at, 'tek', 1).slips.length === 0);
test('Takım eşleşmesi', settle(s, [{ ...m, away: m.home }]) === 'Kontrol gerekli');
test('Sonradan kayıt', settle({ ...s, saved: ko }, [m]) === 'Kontrol gerekli');
test('Yanlış skor', settle(s, [{ ...m, result: { ft: [-1, 0] } }]) === 'Kontrol gerekli');
test('Eksik sonuç kaybetmez', settle(s, [pre]) === 'Bekliyor');
test(
  'Kontrol kayıtları paydaya girmez',
  report([
    { s, r: 'Kontrol gerekli' },
    { s, r: 'Bekliyor' },
  ]).brier === null,
);
test('Grafik uç noktaları', points([0, -1, 1]) === '0,33 150,60 300,6');
test('Sabit grafik', points([1, 1]) === '0,33 300,33');
const orig = globalThis.fetch;
try {
  globalThis.fetch = async () => {
    throw Error('offline');
  };
  test('Ağ kesintisi', (await loadJson('qa.json')) === null);
  globalThis.fetch = async () => new Response('<html/>', { headers: { 'content-type': 'text/html' } });
  test('HTML yanıtı', (await loadJson('qa.json')) === null);
  globalThis.fetch = async () => new Response('{');
  test('Bozuk JSON', (await loadJson('qa.json')) === null);
  globalThis.fetch = async () => Response.json(pre);
  test('Önbellek yeniden deneme', (await loadJson('qa.json')).id === pre.id);
  globalThis.fetch = async (file) =>
    file.includes('desk/') ? new Response('', { status: 404 }) : Response.json(pre);
  test('Tam dosyaya geçiş', (await loadJson('desk/fallback.json')).code === pre.code);
} finally {
  globalThis.fetch = orig;
}
for (const k of ['model', 'fixture']) {
  const future = { ...pre, provenance: { ...pre.provenance, [k]: { t: new Date(at + 1000).toISOString() } } };
  test('Gelecek bilgi engeli ' + k, !candidates(future, at).length);
}
test('Olasılık tablosu eksik', !candidates({ ...pre, model: { ...pre.model, probs: undefined } }, at).length);
for (const status of ['cancelled', 'postponed', 'finished'])
  test('Sonuç inceleme ' + status, settle(s, [{ ...pre, status }]) === 'Kontrol gerekli');
console.log({
  tests,
  raw: raw.length,
  rows: rows.length,
  valid,
  maxError,
  stats: rows.filter((x) => x.pre.stats).length,
  flags: rows.filter((x) => x.pre.flags?.some((f) => f.includes('güven'))).length,
});
