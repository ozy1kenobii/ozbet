import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useJson } from '../lib/data';
import { fmtDateTime, fmtShortDate, fmtTime, num, pct, signedNum } from '../lib/format';
import { Loading } from '../components/ui';
type Score = {
  n: number;
  hit: number;
  brier: number;
  loss: number;
  draw: number;
  actual: number;
  drawTop: number;
  net?: number;
};
type Bin = { lo: number; n: number; actual: number; mean: number };
type Side = {
  leaderPointsGap?: number[];
  safePointsGap?: number[];
  missing: string[];
  key: number;
  pos?: number;
  pts?: number;
  n?: number;
  leaders?: { name: string; goals: number; starts: number }[];
  missingGoals?: number;
  coachDays?: number;
  xi?: string[];
  known?: number;
  starts?: number;
  pressures90?: number;
  counters90?: number;
};
type Row = {
  id: string;
  names: string[];
  league: string;
  kickoff: string;
  created: string;
  oddsAt: string;
  baseAt: string;
  models: Record<string, number[]>;
  market: number[];
  ref?: { p: Record<string, number>; source: string; t: string };
  fav: number;
  fail: number;
  spread: number;
  opponent: number[];
  form: number[];
  reasons: string[];
  hi: number[];
  lo: number[];
  goals: number[];
  info: {
    sides: Side[];
    official: {
      name: string;
      full?: string;
      n?: number;
      cards?: number;
      pen?: number;
      fouls?: { mean: number; n: number };
    };
    crowd?: { p: number[]; region: string; n: number };
    external?: string;
    externalAt?: string;
  };
  scenarios: { label: string; minute: number; rates: number[]; diff: number; p: number[] }[];
};
type Day = { day: string; version: string; rows: Record<string, Row> };
type Status = {
  version: string;
  days: Record<string, number>;
  created: string;
  archive: number;
  train: number;
  warm: number;
  extra: number;
  events: number;
  excluded: number;
  locked: number;
  weights: Record<string, number>;
  results: Record<string, Score>;
  groups: { league: Record<string, Score>; season: Record<string, Score> };
  drawBins: Bin[];
  failureBins: Bin[];
  misses: Record<string, number>;
  forward: { n: number; unscored: number; Birleşik?: Score; Piyasa?: Score };
  replay: { metrics: Record<string, Score>; interval: number[]; excluded: string[]; days: number };
  health: { file: string; n: number; error?: string; source: string; last?: string }[];
  errors: Record<string, string>;
};
const names = ['Ev sahibi', 'Beraberlik', 'Deplasman'];
const select =
  'w-full min-w-0 bg-surface border border-line rounded-lg px-3 py-2.5 text-[15px] font-medium';
const box = 'panel p-4 sm:p-5 min-w-0 space-y-3';
const labs = ['Senaryolar', 'Takım ve hakem', 'Modeller', 'Karnemiz', 'Veri kontrolü'];
const n = (i: number) => num(i, 0);
function Bars({ p, base }: { p: number[]; base?: number[] }) {
  return (
    <div className="space-y-2">
      {p.map((v, i) => (
        <div key={i} className="grid grid-cols-[78px_1fr_60px] items-center text-sm gap-1.5">
          <span>{names[i]}</span>
          <div className="bg-sunken rounded h-3 relative">
            <div className="h-full bg-accent rounded" style={{ width: pctCss(v) }} />
            {base && (
              <span className="absolute -top-0.5 h-4 w-0.5 bg-ink" style={{ left: pctCss(base[i]) }} />
            )}
          </div>
          <b className="text-right tabular-nums">{pct(v, 1)}</b>
        </div>
      ))}
    </div>
  );
}
function pctCss(i: number) {
  return i * 100 + '%';
}
function Sim({ m }: { m: Row }) {
  const [ix, set] = useState(0),
    s = m.scenarios[ix],
    b = m.scenarios[0];
  return (
    <section className={box}>
      <h2 className="h-section">Maç nasıl değişir?</h2>
      <p className="t-meta">
        90 adımlı Markov hesabı · Başlangıç gol beklentisi {m.goals.map((v) => num(v)).join(' / ')}
      </p>
      <select
        aria-label="Maç senaryosu"
        className={select}
        value={ix}
        onChange={(e) => set(+e.target.value)}
      >
        {m.scenarios.map((c, i) => (
          <option value={i} key={i}>
            {c.label}
            {c.minute ? ' · ' + c.minute + '. dk' : ''}
          </option>
        ))}
      </select>
      <p className="text-sm font-medium">
        {s.minute}. dakika · {s.diff > 0 ? '1–0' : s.diff < 0 ? '0–1' : '0–0'} · Gol hızı{' '}
        {s.rates.map((v) => '×' + num(v)).join(' / ')}
      </p>
      <Bars p={s.p} base={ix ? b.p : undefined} />
      <div className="bg-sunken rounded-lg p-3 text-sm">
        {ix ? (
          <>
            Başlangıca göre fark {s.p.map((v, i) => signedNum(100 * (v - b.p[i]), 1)).join(' / ')} puan.
            Siyah çizgi başlangıcı gösterir.
          </>
        ) : (
          'Listeden bir maç durumu seç. Hesap, o dakikadan itibaren skor değiştikçe gol hızını yeniden belirler.'
        )}
      </div>
      <p className="t-meta">
        Senaryo katsayıları varsayımdır. Bunlar canlı olay veya hava tahmini değildir. Bu hesap birleşik
        modelden bağımsızdır.
      </p>
    </section>
  );
}
function Teams({ m }: { m: Row }) {
  const o = m.info.official;
  return (
    <div className="space-y-3">
      {m.info.sides.map((s, i) => (
        <section key={i} className={box}>
          <h2 className="h-section">{m.names[i]}</h2>
          <div className="text-sm">
            Yakın dönem {m.form[i]} maç · Rakip gücüne göre form {signedNum(m.opponent[i])}
          </div>
          <p className="t-meta">
            Son 6 maçta alınan sonuçla Elo beklentisinin farkı. Sıfırın üstü beklentiyi aşar.
          </p>
          {s.pts != null ? (
            <p className="text-sm">
              {s.pos}. sıra · Galibiyetle {s.pts + 3}, beraberlikle {s.pts + 1}, mağlubiyetle {s.pts}{' '}
              puan.
            </p>
          ) : (
            <p className="t-meta">Puan tablosu yok.</p>
          )}
          {s.leaderPointsGap && (
            <p className="text-sm">
              Liderin mevcut puanına göre galibiyet / beraberlik / mağlubiyet farkı{' '}
              {s.leaderPointsGap.join(' / ')}
            </p>
          )}
          {s.safePointsGap && (
            <p className="text-sm">
              Güvenli sıranın mevcut puanına göre fark {s.safePointsGap.join(' / ')}
            </p>
          )}
          <p className="text-sm">
            {s.missing.length
              ? s.missing.length + ' eksik bildirildi · ' + s.missing.join(', ')
              : 'Eksik oyuncu kaydı yok.'}
          </p>
          {s.n && (
            <>
              <p className="t-meta">
                2025/26 · {s.n} maç · Bildirilen eksiklerin tam adla eşleşen gol toplamı {s.missingGoals}
              </p>
              {s.leaders?.map((p) => (
                <p key={p.name} className="flex justify-between gap-2 text-sm">
                  <span className="capitalize">{p.name}</span>
                  <b>
                    {p.goals} gol · {p.starts} ilk 11
                  </b>
                </p>
              ))}
            </>
          )}
          <p className="text-sm">{s.xi ? 'İlk 11 · ' + s.xi.join(', ') : 'Doğrulanmış ilk 11 yok.'}</p>
          {s.known != null && (
            <p>
              {s.known}/11 oyuncunun önceki sezonda toplam {s.starts} ilk 11 kaydı var.
            </p>
          )}
          <p className="t-meta">
            Antrenör süresi {s.coachDays != null ? s.coachDays + ' gün' : '—'} · 90 dakikada pres{' '}
            {num(s.pressures90, 1)} · Kontra {num(s.counters90, 1)}
          </p>
        </section>
      ))}
      <section className={box}>
        <h2 className="h-section">Hakem geçmişi</h2>
        <p>{o.full || o.name || 'Atama bilgisi yok'}</p>
        {o.n ? (
          <p className="text-sm">
            2025/26 · {o.n} maçta maç başına {num(o.cards)} kart kaydı ve {num(o.pen)} penaltı golü.
          </p>
        ) : (
          <p className="t-meta">Tekil arşiv eşleşmesi yok.</p>
        )}
        <p className="t-meta">
          {o.fouls?.n
            ? o.fouls.n + ' maçta ortalama ' + num(o.fouls.mean) + ' faul.'
            : 'Faul geçmişi yok.'}{' '}
          Hakem ve kadro kayıtları bilgi amaçlıdır.
        </p>
      </section>
    </div>
  );
}
function Prices({ m }: { m: Row }) {
  const c = m.info.crowd;
  return (
    <section className={box}>
      <h2 className="h-section">Piyasa karşılaştırması</h2>
      <div className="text-sm font-semibold">İlk kayıt · {fmtDateTime(m.baseAt)}</div>
      <Bars p={m.market} />
      {m.ref ? (
        <>
          <div className="text-sm font-semibold">
            Uluslararası · {m.ref.source} · {fmtDateTime(m.ref.t)}
          </div>
          <Bars p={['1', 'X', '2'].map((k) => m.ref!.p[k])} />
        </>
      ) : (
        <p>Uluslararası referans yok.</p>
      )}
      <p className="t-meta">Oranlardan hesaplanan olasılıklar, oynanma yüzdesini göstermez.</p>
      {c ? (
        <>
          <p>
            {c.region} · {n(c.n)} kupon
          </p>
          <Bars p={c.p} />
        </>
      ) : (
        <p className="text-sm">Doğrulanmış kupon dağılımı yok.</p>
      )}
      {m.info.external && (
        <p className="t-meta">
          {m.info.external} · {fmtDateTime(m.info.externalAt)}
        </p>
      )}
    </section>
  );
}
function BinTable({ bins, title }: { bins: Bin[]; title: string }) {
  return (
    <section className={box}>
      <h3 className="h-section">{title}</h3>
      <div className="grid grid-cols-4 text-xs text-muted">
        <span>Aralık</span>
        <span>Maç</span>
        <span>Tahmin</span>
        <span>Gerçek</span>
      </div>
      {bins.map((b) => (
        <div className="grid grid-cols-4 text-sm tabular-nums" key={b.lo}>
          <span>
            {n(100 * b.lo)}–{n(100 * b.lo + 10)}
          </span>
          <span>{n(b.n)}</span>
          <span>{pct(b.mean, 1)}</span>
          <b>{pct(b.actual, 1)}</b>
        </div>
      ))}
    </section>
  );
}
function Audit({ s }: { s: Status }) {
  const [league, set] = useState(''),
    r = s.results['Birleşik'],
    q = s.groups.league[league] || r,
    a = s.replay,
    f = s.forward;
  return (
    <div className="space-y-3">
      <section className={box}>
        <h2 className="h-section">OZBET arşiv sınaması</h2>
        <p className="t-meta">
          {a.days} gün · {a.metrics.REV12.n} tek maç · {a.excluded.length} kodsuz satır dışarıda. Her
          maçın en yüksek olasılıklı sonucuna bir sanal birim.
        </p>
        <div className="grid grid-cols-4 text-xs text-muted">
          <span>Yöntem</span>
          <span>İsabet</span>
          <span>Brier</span>
          <span>Net birim</span>
        </div>
        {Object.entries(a.metrics).map(([k, v]) => (
          <div key={k} className="grid grid-cols-4 text-sm tabular-nums">
            <b>{k}</b>
            <span>
              {v.hit}/{v.n}
            </span>
            <span>{num(v.brier, 4)}</span>
            <b className="text-loss">{signedNum(v.net)}</b>
          </div>
        ))}
        <p className="bg-sunken p-3 rounded-lg text-sm">
          REV12 bu örnekte piyasayı geçemedi. Piyasaya göre Brier farkının gün bazlı %95 aralığı{' '}
          {a.interval.map((v) => signedNum(v, 4)).join(' ile ')}. Düşük Brier daha iyi.
        </p>
        <p className="t-meta">
          Geriye dönük hesap. Kişisel kupon geçmişi veya canlı performans değildir.
        </p>
        <h3 className="font-semibold">İleriye dönük kayıt</h3>
        <p className="text-sm">
          {s.locked} etkin kayıt · {f.n} sonuçlandı · {f.unscored} geçmiş kayıt bekliyor.
        </p>
        {f.Birleşik && (
          <p>
            REV12 Brier {num(f.Birleşik.brier, 4)} · Piyasa {num(f.Piyasa?.brier, 4)} · Sanal net{' '}
            {signedNum(f.Birleşik.net)}
          </p>
        )}
      </section>
      <section className={box}>
        <h2 className="h-section">Ligler ve sezonlar</h2>
        <p className="t-meta">
          OpenFootball · {n(s.train)} eğitim, {n(s.warm)} ağırlık ayarı ve {n(r.n)} test maçı. Kapsam lig
          ve sezona göre değişir.
        </p>
        <select
          className={select}
          aria-label="Sınama ligi"
          value={league}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">2024/25 ve 2025/26 · Tüm ligler</option>
          {Object.keys(s.groups.league).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <p>
          {n(q.hit)} / {n(q.n)} isabet · {pct(q.hit / q.n, 1)} · Brier {num(q.brier, 4)}
        </p>
        <p className="text-sm">
          Beraberlik tahmini ortalama {pct(q.draw, 2)}. Gerçekleşen {pct(q.actual, 2)}. Beraberlik{' '}
          {q.drawTop} maçta ilk sıradaydı.
        </p>
        {Object.entries(s.groups.season).map(([k, v]) => (
          <p key={k} className="t-meta">
            {k} · {n(v.n)} maç · {pct(v.hit / v.n, 1)} isabet · Brier {num(v.brier, 4)}
          </p>
        ))}
        <h3 className="font-semibold">Yanlış tahminler · Tüm ligler</h3>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(s.misses).map(([k, v]) => (
            <div key={k} className="rounded bg-sunken p-2 text-sm flex justify-between">
              {k}
              <b>{n(v)}</b>
            </div>
          ))}
        </div>
      </section>
      <BinTable title="Beraberlik · Tüm ligler" bins={s.drawBins} />
      <BinTable title="Modelin ilk seçiminin tutmaması" bins={s.failureBins} />
    </div>
  );
}
function Models({ m, s }: { m: Row; s: Status }) {
  return (
    <section className={box}>
      <h2 className="h-section">Model karşılaştırması</h2>
      <p className="t-meta">
        Solda maç olasılıkları, altta sezon testindeki hata ve gelecek maçlara ayrılan ağırlık. Küçük
        hata daha iyi.
      </p>
      <div className="grid grid-cols-[2fr_1fr_1fr_1fr] text-xs text-right text-muted">
        <span className="text-left">Model</span>
        <span>1</span>
        <span>X</span>
        <span>2</span>
      </div>
      {Object.entries(m.models)
        .reverse()
        .map(([k, p]) => (
          <div key={k} className="border-t border-line pt-2">
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr] text-sm tabular-nums">
              <b>{k}</b>
              {p.map((v, i) => (
                <span key={i} className="text-right">
                  {pct(v, 1)}
                </span>
              ))}
            </div>
            <div className="t-meta mt-1">
              Brier {num(s.results[k]?.brier, 4)} · Log kaybı {num(s.results[k]?.loss, 3)}
              {s.weights[k] != null ? ' · Ağırlık ' + pct(s.weights[k], 1) : ''}
            </div>
          </div>
        ))}
    </section>
  );
}
function Health({ s }: { s: Status }) {
  return (
    <section className={box}>
      <h2 className="h-section">Veri kontrolü</h2>
      <p>
        {n(s.archive)} tarihsel skor · {n(s.events)} ayrıntılı maç · {n(s.extra)} yeni sezon skoru.
      </p>
      <p className="t-meta">
        Aynı gün ve ligde çelişkili skor veya takım eşleşmesi nedeniyle {s.excluded} yeni sezon kaydı
        kullanılmadı.
      </p>
      <p className="t-meta">
        Model hatası {Object.keys(s.errors).join(', ') || 'yok'} · Son üretim {fmtDateTime(s.created)}{' '}
        TSİ
      </p>
      {s.health.map((v) => (
        <div key={v.file} className="border-t border-line pt-2 flex justify-between text-sm">
          <div>
            {v.source}
            <div className="t-meta">{v.file}</div>
          </div>
          <div className="text-right">
            {v.error ? 'Alınamadı' : n(v.n) + ' kayıt'}
            <div className="t-meta">{v.last ?? v.error}</div>
          </div>
        </div>
      ))}
    </section>
  );
}
export function Desk({ day, status: s, initial }: { day: Day; status: Status; initial?: string }) {
  const [id, choose] = useState(initial || ''),
    [query, search] = useState(''),
    [tab, setTab] = useState(0),
    [order, sort] = useState('time');
  const items = Object.values(day.rows).filter((v) =>
    (v.names.join(' ') + ' ' + v.league)
      .toLocaleLowerCase('tr')
      .includes(query.trim().toLocaleLowerCase('tr')),
  );
  items.sort((a, b) =>
    order === 'draw'
      ? b.models.Birleşik[1] - a.models.Birleşik[1]
      : order === 'risk'
        ? b.fail - a.fail
        : order === 'spread'
          ? b.spread - a.spread
          : order === 'top'
            ? Math.max(...b.models.Birleşik) - Math.max(...a.models.Birleşik)
            : a.kickoff.localeCompare(b.kickoff),
  );
  const m = items.find((v) => v.id === id) || items[0],
    p = m?.models.Birleşik,
    top = p?.indexOf(Math.max(...p));
  return (
    <div className="space-y-4">
      <header className="bg-[#10253a] text-white p-5 sm:p-6 rounded-xl relative overflow-hidden">
        <div className="flex items-center justify-between text-xs tracking-widest font-semibold text-[#83e3ca]">
          <span>OZBET / REV12</span>
          <span>MBS 1 · SANAL TEST</span>
        </div>
        <div className="mt-3 flex items-end justify-between flex-wrap gap-2">
          <h1 className="display text-4xl font-semibold">Maç laboratuvarı</h1>
          <span className="text-sm text-[#d7e8ef]">
            {Object.keys(day.rows).length} maç · {Object.keys(s.weights).length} model
          </span>
        </div>
        <p className="mt-2 text-sm text-[#d7e8ef]">
          Arşiv testinde üstünlük doğrulanmadı. REV12 yalnızca sanal testte.
        </p>
      </header>
      {initial && !day.rows[initial] && !id && (
        <p role="status">Bu maç için kayıt yok. Günün diğer maçları gösteriliyor.</p>
      )}
      <div className="grid sm:grid-cols-[1fr_1fr_1.6fr] gap-2">
        <input
          aria-label="Takım veya lig ara"
          className={select}
          placeholder="Takım veya lig ara"
          type="search"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            choose('');
          }}
        />
        <select
          aria-label="Sıralama"
          value={order}
          className={select}
          onChange={(e) => {
            sort(e.target.value);
            choose('');
          }}
        >
          <option value="time">Başlama saati</option>
          <option value="top">En yüksek olasılık</option>
          <option value="draw">Beraberlik olasılığı</option>
          <option value="risk">Favori kaybı veya beraberlik</option>
          <option value="spread">Model farkı</option>
        </select>
        <select
          aria-label="İncelenecek maç"
          className={select}
          onChange={(e) => choose(e.target.value)}
          value={m?.id || ''}
        >
          {items.map((x) => (
            <option key={x.id} value={x.id}>
              {fmtTime(x.kickoff)} · {x.names.join(' – ')}
            </option>
          ))}
        </select>
      </div>
      <nav className="flex flex-wrap gap-1.5" aria-label="Analiz">
        {labs.map((label, i) => (
          <button key={label} className="chip" aria-pressed={tab === i} onClick={() => setTab(i)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="grid md:grid-cols-2 gap-4 items-start">
        {m ? (
          <div
            className={tab === 0 ? 'space-y-3 min-w-0' : 'space-y-3 min-w-0 order-last md:order-first'}
          >
            <section className={box}>
              <div className="flex justify-between items-center t-meta">
                <span>
                  {m.league} · {fmtShortDate(day.day)} · {fmtTime(m.kickoff)}
                </span>
                <b className="bg-sunken px-2 py-1 rounded text-warn">
                  {m.reasons.length ? 'PAS' : 'SANAL KAYIT'}
                </b>
              </div>
              <h2 className="display text-[27px] font-semibold leading-tight">{m.names.join(' – ')}</h2>
              <div className="flex h-2 rounded overflow-hidden" aria-hidden="true">
                {p.map((v, i) => (
                  <span
                    key={i}
                    className={['bg-accent', 'bg-[#bc8434]', 'bg-[#16867b]'][i]}
                    style={{ width: pctCss(v) }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {p.map((v, i) => (
                  <div key={i} className={i === top ? 'text-accent' : ''}>
                    <div className="text-[13px] font-medium">{names[i]}</div>
                    <b className="display text-3xl">{pct(v, 1)}</b>
                    <div className="t-meta">
                      {pct(m.lo[i])} – {pct(m.hi[i])}
                    </div>
                  </div>
                ))}
              </div>
              <p className="t-meta">
                Alt ve üst değerler modellerin tahmin aralığıdır. Güven aralığı değildir.
              </p>
              <div className="bg-sunken rounded-lg p-3 text-sm">
                <p className="flex items-center justify-between gap-3">
                  <span>{m.names[m.fav === 0 ? 0 : 1]} · Puan kaybı riski</span>
                  <b className="text-lg">{pct(m.fail, 1)}</b>
                </p>
                <p className="t-meta">
                  İlk piyasa kaydında iki takım arasındaki favori. Beraberlik ve yenilgi birlikte.
                </p>
              </div>
              {Date.now() >= Date.parse(m.kickoff) && (
                <p className="font-semibold text-warn">Başlama saati geçti · Maç öncesi arşiv</p>
              )}
              <p className="text-sm">{m.reasons.join(' · ') || 'Yalnızca ileriye dönük izleme.'}</p>
              <p className="t-meta">
                Oran kaydı {fmtDateTime(m.oddsAt)} · Analiz {fmtDateTime(m.created)} TSİ
              </p>
            </section>
            {tab === 0 ? <Prices m={m} /> : <Sim key={m.id} m={m} />}
          </div>
        ) : (
          <p className={box}>Bu aramayla eşleşen maç yok.</p>
        )}
        {tab === 3 ? (
          <Audit s={s} />
        ) : tab === 4 ? (
          <Health s={s} />
        ) : (
          m &&
          (tab === 0 ? <Sim key={m.id} m={m} /> : tab === 1 ? <Teams m={m} /> : <Models s={s} m={m} />)
        )}
      </div>
    </div>
  );
}
export default function Pro() {
  const { date, id } = useParams(),
    s = useJson<Status>('pro/status.json'),
    d = useJson<Day>('pro/' + date + '.json');
  if (s.state === 'loading' || d.state === 'loading') return <Loading />;
  return (
    <>
      <div className="flex gap-2 flex-wrap items-center mb-3">
        <Link className="text-accent font-semibold" to="/">
          ← Bülten
        </Link>
        {s.state === 'ready' &&
          Object.keys(s.data.days).map((k) => (
            <Link key={k} className="chip" aria-pressed={date === k} to={'/pro/' + k}>
              {fmtShortDate(k)}
            </Link>
          ))}
        <Link className="chip" to={'/lab/' + date}>
          REV05
        </Link>
      </div>
      {d.state === 'ready' &&
      s.state === 'ready' &&
      d.data.day === date &&
      s.data.version === d.data.version ? (
        <Desk key={date + '-' + id} day={d.data} status={s.data} initial={id} />
      ) : (
        <div className={box}>Bu tarih için REV12 kaydı bulunamadı.</div>
      )}
    </>
  );
}
