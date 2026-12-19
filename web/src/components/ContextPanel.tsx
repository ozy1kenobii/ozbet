import { useState } from 'react';
import { fmtDateTime, num, pct } from '../lib/format';

type P = Record<'1' | 'X' | '2', number>;
type Ref = { t: string; source: string; p: P };
type Point = { t: string; odds: P };
type Trial = { p: P; used: string[] };
type Missing = { n: number; key: number; recent: number };
type Detail = {
  base_at: string;
  created: string;
  context: {
    travel: { cities: string[]; km: number } | null;
    rest: (number | null)[];
    squad: (Missing | null)[];
    path: Point[];
    ref: Ref | null;
  };
  trial: Trial | null;
  refs: Ref[];
};
export type MatchContext = { day: string; rows: Record<string, Detail> };
type Score = { brier: number; hits: number; logloss: number };
type Test = { n: number; days: number; interval: number[] | null; base: Score; test: Score };
export type Research = {
  sample: number;
  training: number;
  history: Record<string, Test> & { by_league: Record<string, Test> };
  forward: Test;
  models: Record<string, { n: number; leagues: Record<string, number> } | null>;
};

const keys = ['1', 'X', '2'] as const;
const labels: Record<string, string> = {
  all: 'Birleşik model',
  calibration: 'Kalibrasyon',
  ref: 'Uluslararası referans',
  move: 'Oran değişimi',
  rest: 'Maç aralığı',
  travel: 'Mesafe',
  squad: 'Kadro',
};
const refName = (id: string) => (id === 'betfair' ? 'Betfair' : 'Piyasa ortalaması');

function PriceLines({ points }: { points: Point[] }) {
  const [pick, choose] = useState<keyof P>('1');
  if (!points.length) return <p className="t-meta">Geçerli yerel oran kaydı yok.</p>;
  const vals = points.map((p) => p.odds[pick]);
  const low = Math.min(...vals),
    high = Math.max(...vals);
  const time = points.map((p) => Date.parse(p.t));
  const xy = vals.map((v, i) => [
    8 + (304 * (time[i] - time[0])) / (time[time.length - 1] - time[0] || 1),
    high === low ? 29 : 48 - (38 * (v - low)) / (high - low),
  ]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Yerel oran geçmişi</h3>
        <div className="flex gap-1">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              aria-label={'Oran ' + k}
              className="chip"
              aria-pressed={pick === k}
              onClick={() => choose(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      {vals.length > 1 ? (
        <div className="rounded-lg bg-sunken px-3 py-2">
          <div className="flex justify-between items-center text-sm">
            <b>{num(vals[0])}</b>
            <span className="t-meta">{vals.length} kayıt</span>
            <b>{num(vals[vals.length - 1])}</b>
          </div>
          <svg
            viewBox="0 0 320 58"
            className="w-full text-accent"
            aria-label={'Kayıtlı oranlar ' + vals.map((v) => num(v)).join(', ')}
            role="img"
          >
            <polyline
              points={xy.map((v) => v.join(',')).join(' ')}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {xy.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="3.2" fill="currentColor" />
            ))}
          </svg>
          <div className="flex justify-between t-meta">
            <span>{fmtDateTime(points[0].t)}</span>
            <span>{fmtDateTime(points[points.length - 1].t)}</span>
          </div>
        </div>
      ) : (
        <p className="t-meta">
          Tek gözlem · {fmtDateTime(points[0].t)} · {num(vals[0])}. Hareket hesaplanamadı.
        </p>
      )}
      <details>
        <summary className="text-accent cursor-pointer text-sm">Tüm 1-X-2 kayıtları</summary>
        <table className="w-full text-sm text-right">
          <thead>
            <tr>
              <th className="text-left">TSİ</th>
              {keys.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((r) => (
              <tr key={r.t} className="border-t border-line">
                <td className="text-left py-1">{fmtDateTime(r.t)}</td>
                {keys.map((k) => (
                  <td key={k}>{num(r.odds[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function Extra({
  r,
  lg,
  research,
  blend,
}: {
  r: Detail;
  lg: string;
  research?: Research;
  blend: P;
}) {
  const c = r.context;
  const fit = research?.models.calibration;
  const own = fit?.leagues?.[lg] != null;
  return (
    <section className="space-y-3">
      {r.trial && (
        <div className="rounded-lg p-3 bg-sunken">
          <div className="flex justify-between items-baseline gap-1">
            <b className="text-accent">REV05 · Sanal test</b>
            <span className="t-micro">{fmtDateTime(r.created)} TSİ</span>
          </div>
          <div className="grid grid-cols-3 mt-2 text-center">
            {keys.map((k, i) => {
              const p = r.trial!.p[k],
                d = 100 * (p - blend[k]);
              return (
                <div key={k}>
                  <div className="t-meta">{['Ev', 'Beraberlik', 'Dep.'][i]}</div>
                  <div className="display text-2xl font-semibold">{pct(p, 1)}</div>
                  <div className="t-micro">
                    {d > 0 ? '+' : ''}
                    {num(d, 2)} puan
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 t-meta">Farklar REV04 harmanına göre. Deneyde kullanılan bilgiler</p>
          <p className="text-sm">{r.trial.used.map((k) => labels[k]).join(' · ')}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-1 items-baseline justify-between">
        <h3 className="font-semibold">Maç koşulları</h3>
        {c.travel && (
          <span className="text-accent font-semibold">{c.travel.km.toLocaleString('tr-TR')} km</span>
        )}
      </div>
      <p className="t-meta">
        {c.travel
          ? c.travel.cities.join(' – ') +
            ' · Kulüp şehir merkezleri arasındaki kuş uçuşu mesafe. Gerçek yolculuk süresi bilinmiyor.'
          : 'Şehir eşleşmedi. Mesafe modele alınmadı.'}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {[0, 1].map((i) => {
          const a = c.squad[i];
          return (
            <div className="rounded-lg border border-line p-3 text-sm" key={i}>
              <b>{i ? 'Deplasman' : 'Ev sahibi'}</b>
              <p>{c.rest[i] ? c.rest[i] + ' gün ara' : 'Ara bilinmiyor'}</p>
              {a ? (
                <>
                  <p>
                    {a.n} eksik · {a.key} kilit
                  </p>
                  <p className="t-meta">Son 7 günde {a.recent} yeni kayıt</p>
                </>
              ) : (
                <p className="t-meta">Eksik listesi yok</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="t-meta">
        Ara, arşivdeki son lig maçından hesaplanır. Eksik listesi olmayan takımın kadro durumu
        belirsizdir.{' '}
        {r.trial && !r.trial.used.includes('squad') && 'Kadro bilgisi bu hesapta kullanılmadı.'}
      </p>
      <PriceLines points={c.path} />
      <div className="border-t border-line pt-3">
        <h3 className="font-semibold">Uluslararası referans</h3>
        {c.ref ? (
          <>
            <p className="text-sm">
              {refName(c.ref.source)} · {fmtDateTime(c.ref.t)} TSİ
            </p>
            <p className="text-sm">{keys.map((k) => k + '  ' + pct(c.ref!.p[k], 1)).join('  /  ')}</p>
            <p className="t-meta">
              Marjı çıkarılmış olasılıklar. Kupon sayısını veya yatırılan para payını göstermez.
            </p>
          </>
        ) : (
          <p className="t-meta">İlk kayıt anında doğrulanmış referans yok.</p>
        )}
        {r.refs.length > 1 && (
          <details>
            <summary className="text-accent text-sm cursor-pointer">
              Referans geçmişi · {r.refs.length} gözlem
            </summary>
            {r.refs.map((v) => (
              <p key={v.t} className="text-sm py-1 border-b border-line">
                {fmtDateTime(v.t)} · {refName(v.source)} · {keys.map((k) => pct(v.p[k], 1)).join(' / ')}
              </p>
            ))}
            <p className="t-meta">Sonraki gözlemler ilk tahmini değiştirmez.</p>
          </details>
        )}
      </div>
      {fit && (
        <p className="t-meta">
          Son eğitimde {fit.n} maç kullanıldı.{' '}
          {own
            ? lg + ' için lige özel kalibrasyon mevcut.'
            : 'Bu lig için ortak kalibrasyon kullanılıyor.'}
        </p>
      )}
    </section>
  );
}

function ScoreView({ test }: { test: Test }) {
  if (!test?.n) return <p className="t-meta my-2">Bu karşılaştırma için yeterli maç birikmedi.</p>;
  const delta = test.test.brier - test.base.brier;
  return (
    <div>
      <table className="w-full text-sm text-right my-2">
        <thead className="text-muted">
          <tr>
            <th className="text-left">Yöntem</th>
            <th>İsabet</th>
            <th>Brier</th>
            <th>Log kaybı</th>
          </tr>
        </thead>
        <tbody>
          {(['base', 'test'] as const).map((k) => (
            <tr key={k} className="border-t border-line">
              <th className="py-2 text-left font-semibold">{k === 'base' ? 'REV04' : 'Deney'}</th>
              <td>
                {test[k].hits}/{test.n}
              </td>
              <td>{num(test[k].brier, 4)}</td>
              <td>{num(test[k].logloss, 4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="t-meta">
        {test.days} gün · Brier farkı {delta > 0 ? '+' : ''}
        {num(delta, 5)}. Düşük hata daha iyi.
      </p>
      {test.interval ? (
        <p className="t-meta mt-1">
          %95 aralık {num(test.interval[0], 5)} ile {num(test.interval[1], 5)} arasında.{' '}
          {test.interval[0] <= 0 && test.interval[1] >= 0
            ? 'Kesin üstünlük gösterilemedi.'
            : 'Bağımsız doğrulama gerekiyor.'}
        </p>
      ) : (
        <p className="t-meta">Aralık hesabına yeterli gün yok.</p>
      )}
    </div>
  );
}

export function ResearchCard({ research: r }: { research: Research }) {
  const [choice, setChoice] = useState('all');
  const [league, setLeague] = useState('');
  const h = r.history;
  return (
    <section className="panel p-4 space-y-3">
      <h2 className="h-section">REV05 · Gün gün test</h2>
      <p className="t-meta">
        {r.sample} arşiv maçından her test günü için yalnız sonucu daha önce kayda girmiş maçlarla eğitim
        yapıldı. İlk günler eğitim içindir.
      </p>
      <select
        aria-label="Etkiyi incele"
        className="tap px-2 w-full bg-surface border border-line rounded-lg"
        value={choice}
        onChange={(e) => {
          setChoice(e.target.value);
          setLeague('');
        }}
      >
        {Object.entries(labels).map(([k, v]) => (
          <option value={k} key={k}>
            {v}
          </option>
        ))}
      </select>
      {choice === 'all' && (
        <select
          aria-label="Test ligi"
          value={league}
          onChange={(e) => setLeague(e.target.value)}
          className="tap w-full px-2 bg-surface border border-line rounded-lg"
        >
          <option value="">Tüm ligler</option>
          {Object.keys(h.by_league).map((k) => (
            <option key={k} value={k}>
              {k} · {h.by_league[k].n} maç
            </option>
          ))}
        </select>
      )}
      <ScoreView test={league ? h.by_league[league] : h[choice]} />
      <p className="t-meta">
        Birleşik model tüm uygun bilgileri birlikte dener. Diğer seçenekler yalnız seçilen etkiyi aynı
        maçlarda REV04 harmanıyla karşılaştırır.
      </p>
      <div className="border-t border-line pt-3">
        <h3 className="font-semibold mb-1">Maç öncesi sabitlenenler</h3>
        <ScoreView test={r.forward} />
      </div>
      <p className="t-micro">
        Konumlar{' '}
        <a className="underline" href="https://www.geonames.org/">
          GeoNames
        </a>{' '}
        ·{' '}
        <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
          CC BY 4.0
        </a>{' '}
        · Şehir eşlemesi ve mesafe hesabı OZBET.
      </p>
    </section>
  );
}
