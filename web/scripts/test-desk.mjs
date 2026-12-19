// Unit checks run offline using Vite's existing build dependency.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { outputFiles } = await build({
  entryPoints: ['src/desk/engine.ts'],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const engine = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const { generate, settle, ledger, product, timeTR, reason, folded } = engine;
let n = 0;
const check = (v, w) => {
  assert.deepEqual(v, w);
  n++;
};
const date = '2026-12-19',
  now = Date.parse(date + 'T19:30:00+03:00');
function match(i) {
  return {
    id: 'm' + i,
    code: String(i),
    home: { name: 'H' + i },
    away: { name: 'A' + i },
    mbs: 1,
    kickoff: date + 'T22:30:00+03:00',
    status: 'scheduled',
    model: { data_quality: 'high', probs: { 1: 0.48, 2: 0.26, X: 0.26, BTTS_Y: 0.47, BTTS_N: 0.53 } },
    odds: { 1: 2, X: 3.55, 2: 3.56, BTTS_Y: 2, BTTS_N: 1.7 },
    provenance: { odds: { t: date + 'T19:00:00+03:00' } },
  };
}
const data = { date, matches: Array.from({ length: 10 }, (_, i) => match(i + 1)) };
const run = (x = data, t = now, mode = 'karma', min = 4) => generate(x, t, mode, min).slips;
const s = run()[0],
  saved = { ...s, saved: now };
check(run().length, 4);
check(new Set(run().flatMap((x) => x.legs.map((a) => a.code))).size, 8);
check(s.price, 4);
check(run(data, now, 'karma', 4.01).length, 0);
check(product(1.61, 2.48), 3.9928);
check(product(2.21, 1.81), 4.0001);
check(
  run(data, now, 'tek', 1).every((v) => v.legs.length === 1),
  true,
);
check(run(data, now, 'gol', 1).length, 0);
check(run(data, Date.parse(s.legs[0].start)).length, 0);
check(run({ date, matches: [match(1), match(1), match(2)] }).length, 0);
check(run({ date: '2026-12-20', matches: data.matches }).length, 0);
check(folded('İzMİR Çığ'), folded('izmir cig'));
check(timeTR(Date.parse('2026-12-19T21:00:00Z')), '2026-12-20');
for (const v of [
  { code: null },
  { mbs: 2 },
  { identity_conflict: true },
  { score_conflict: true },
  { flags: ['Önceki çalıştırmadan'] },
  { model: null },
  { model: { data_quality: 'market', source: 'piyasa' } },
  { status: 'live' },
  { status: 'finished' },
  { provenance: null },
  { provenance: { odds: { t: '2026-12-18' } } },
  { provenance: { odds: { t: '2026-12-22' } } },
])
  check(!!reason({ ...match(1), ...v }, now), true);
check(settle(saved, data.matches), 'Bekliyor');
check(settle(saved, []), 'Kontrol gerekli');
const done = s.legs.map((l) => ({ ...match(l.code), status: 'finished', result: { ft: [2, 1] } }));
check(settle(saved, done), 'Kazandı');
check(
  settle(
    saved,
    done.map((m) => ({ ...m, score_conflict: true })),
  ),
  'Kontrol gerekli',
);
check(
  settle(
    saved,
    done.map((m) => ({ ...m, result: { ft: [-1, 3] } })),
  ),
  'Kontrol gerekli',
);
check(
  settle(
    saved,
    done.map((m) => ({ ...m, result: { ft: [0, 0] } })),
  ),
  'Kaybetti',
);
check(ledger(['Kazandı', 'Kaybetti', 'Bekliyor', 'Kontrol gerekli'].map((r) => ({ s: saved, r }))), {
  n: 2,
  hits: 1,
  net: 2,
  roi: 1,
});
const source = process.env.OZBET_DATA_DIR || '../data';
if (fs.existsSync('dist/data/desk/' + date + '.json') && fs.existsSync(source + '/' + date + '.json')) {
  const read = (dir) => JSON.parse(fs.readFileSync(dir + '/' + date + '.json', 'utf-8'));
  const whole = read(source),
    small = read('dist/data/desk');
  for(const version of [true,'agree'])check(generate(whole,now,'tek',1,undefined,version),generate(small,now,'tek',1,undefined,version));
  for (const mode of ['tek', 'gol', 'karma'])
    check(run(whole, now, mode, mode === 'tek' ? 1 : 4), run(small, now, mode, mode === 'tek' ? 1 : 4));
}
const result = await build({entryPoints:['src/desk/metrics.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {report,points,calendar,csv}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
const config={max:100,gap:1,lead:0,different:false,cut:0,exclude:[]};
for(const rules of [{max:3},{cut:.95},{lead:181},{different:true},{exclude:data.matches.map(m=>m.id)}]){
 check(generate(data,now,'karma',4,{...config,...rules}).slips.length,0);
}
check(report([]).brier,null);
const history=report(['Kazandı','Kaybetti','Bekliyor','Kaybetti','Kontrol gerekli'].map((r,i)=>({r,s:{...saved,p:.5,saved:now+i}})));
check(history.curve,[0,3,2,1]);check(history.dd,2);check(history.maxLoss,2);check(history.brier,.25);
check(points([2,2]),'0,33 300,33');
check(calendar(match(1),now).includes('DTSTART:20261219T193000Z'),true);
check(calendar(match(1),now).includes('TRIGGER:-PT15M'),true);
check(csv([['=A1']]).includes("'=A1"),true);
const multi=(cfg={},day=data,rules=config,min=3,mode='karma')=>generate(day,now,mode,min,rules,false,{count:6,reuse:2,trial:0,size:0,...cfg}).slips
const few={date,matches:data.matches.slice(0,5)}
for(const size of [3,4]){
 const rows=multi({size})
 check(rows.length>0,true)
 check(rows.every(s=>s.legs.length===size&&s.price>=3&&new Set(s.legs.map(l=>l.id)).size===size),true)
 check(rows.every(s=>new Set(s.legs.map(l=>l.family)).size>=2),true)
 check(rows.every(s=>Math.abs(s.legs.reduce((v,l)=>v*l.price,1)-s.price)<1e-8),true)
 check(rows.every(s=>rows.every(t=>s===t||s.legs.filter(l=>t.legs.some(x=>x.id===l.id)).length<=1)),true)
 const all=rows.flatMap(s=>s.legs)
 check(all.every(l=>all.filter(x=>x.id===l.id).length<=2&&all.every(x=>x.id!==l.id||x.market===l.market)),true)
}
check(multi({count:1},few).length,1)
check(multi({reuse:1},few).length,1)
check(multi({},few,{...config,different:true}).length,0)
check(multi({},few,{...config,max:2.99},1).length,0)
check(multi({},{date,matches:few.matches.slice(0,2)}).length,0)
check(multi({trial:56},few).length,0)
check(multi({},few,config,3,'gol').length,0)
check(multi({},few,config,1,'tek')[0].legs.length,1)
console.log(n+' checks passed')
