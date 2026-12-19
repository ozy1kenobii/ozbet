import { Extra, ResearchCard, type MatchContext, type Research } from '../components/ContextPanel';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useJson } from '../lib/data';
import { fmtDateTime, fmtShortDate, fmtTime, num, pct } from '../lib/format';
import { Loading } from '../components/ui';

type P = Record<'1' | 'X' | '2', number>;
type Team = { n: number; elo: number; xg: number | null; xg_n: number; last: string; sources: string[] };
type Entry = {
  odds_at: string | null;
  at: string | null;
  names: string[];
  league: string;
  kickoff: string;
  market: P;
  old: P;
  lab: P;
  blend: P;
  analysis: {
    low: P;
    high: P;
    draws: number;
    scenarios: P[];
    over: number;
    btts: number;
    mc: P;
    scores: [string, number][];
    gap: number;
    home: Team;
    away: Team;
    goals: number[];
    league_n: number;
  };
};
export type LabDay = { mode: 'replay' | 'live'; day: string; rows: Record<string, Entry> };
type Results = { n: number; days: number; interval: number[] | null } & Record<
  'lab' | 'market' | 'old' | 'blend',
  { hits: number; brier: number; logloss: number }
>;
export type LabStatus = {
  research?: Research;
  asof: string;
  historical?: Results;
  historic_day?: string;
  forward: Results;
  days: Record<string, number>;
  health: { file: string; source: string; n: number; last?: string; error?: string }[];
  counts: Record<string, number>;
};
const keys = ['1', 'X', '2'] as const;
const comparisons = [
  ['old', 'OZBET'],
  ['market', 'Piyasa'],
  ['lab', 'Simülasyon'],
  ['blend', 'Harman'],
] as const;
const palette = ['bg-accent', 'bg-[#ba771b]', 'bg-[#00877a]'];

function Metrics({ r }: { r: Results }) {
  if (!r.n) return <p className="t-meta">Henüz sonuçlanmış, maç öncesi kilitli kayıt yok.</p>;
  return (
    <>
      <table className="w-full text-right text-sm my-3">
        <thead className="text-muted">
          <tr>
            <th className="text-left">Yöntem</th>
            <th>İsabet</th>
            <th>Brier</th>
            <th>Log kaybı</th>
          </tr>
        </thead>
        <tbody>
          {comparisons.map(([k, name]) => (
            <tr key={k} className="border-t border-line">
              <th className="text-left py-2 font-semibold">{name}</th>
              <td>
                {r[k].hits}/{r.n}
              </td>
              <td>{num(r[k].brier, 4)}</td>
              <td>{num(r[k].logloss, 4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="t-meta">
        İki hata ölçüsünde de düşük değer daha iyi.{' '}
        {r.interval && (
          <>
            Harman ile piyasa arasındaki Brier farkının %95 aralığı {num(r.interval[0], 5)} ile{' '}
            {num(r.interval[1], 5)}. Örneklem {r.days} gün.
          </>
        )}
      </p>
    </>
  );
}

function Sample({ e }: { e: Entry }) {
  const [scenario, setScenario] = useState(0);
  const a = e.analysis;
  const p = scenario ? a.scenarios[scenario - 1] : e.lab;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-1 t-meta">
        <span>
          {e.league} · {fmtDateTime(e.kickoff)} TSİ
        </span>
        <span>
          {e.at ? 'Kayıt ' + fmtDateTime(e.at) : 'Arşiv denemesi'} · {a.draws.toLocaleString('tr-TR')}{' '}
          koşu
        </span>
      </div>
      <p className="t-meta">
        Arşiv oranının kayıt zamanı {fmtDateTime(e.odds_at)} TSİ. Bu ekran canlı oran göstermez.
      </p>
      <h2 className="display text-3xl font-semibold leading-tight">{e.names.join(' – ')}</h2>
      <div className="flex flex-wrap gap-1.5" aria-label="Hücum senaryosu">
        {['Temel', 'Ev −%15', 'Dep. −%15'].map((v, i) => (
          <button
            type="button"
            key={v}
            aria-pressed={scenario === i}
            onClick={() => setScenario(i)}
            className="chip"
          >
            {v}
          </button>
        ))}
      </div>
      <p className="t-meta">
        {scenario
          ? 'Seçilen tarafın gol beklentisi %15 azaltıldı. Sadece aşağıdaki renkli grafik ve üç yüzde değişir. Bu varsayımsal bir stres testidir.'
          : 'Ev sahibi, beraberlik ve deplasman için simülasyon modelinin olasılıkları.'}
      </p>
      <div className="flex gap-px rounded-full h-3 overflow-hidden" aria-hidden="true">
        {keys.map((k, i) => (
          <div key={k} className={palette[i]} style={{ width: p[k] * 100 + '%' }} />
        ))}
      </div>
      <div className="grid grid-cols-3 text-center">
        {keys.map((k, i) => (
          <div key={k}>
            <span className="t-meta">
              <i className={'inline-block mr-1 rounded-full w-2 h-2 ' + palette[i]} />
              {['Ev', 'Beraberlik', 'Dep.'][i]}
            </span>
            <div className="display text-[28px] font-semibold">{pct(p[k], 1)}</div>
          </div>
        ))}
      </div>
      <table className="w-full text-right text-sm">
        <thead>
          <tr className="text-muted">
            <th className="text-left">Temel senaryo</th>
            {keys.map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comparisons.map(([k, name]) => (
            <tr className="border-t border-line" key={k}>
              <th className="py-2 text-left font-semibold">{name}</th>
              {keys.map((t) => (
                <td key={t}>{pct(e[k][t], 1)}</td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-line text-muted">
            <th className="py-2 text-left font-normal">%90 aralık</th>
            {keys.map((k) => (
              <td key={k} className="text-xs">
                {Math.round(a.low[k] * 100)}–{Math.round(a.high[k] * 100)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="t-meta">
        Aralık, 500 farklı takım gücü örneğinde simülasyon olasılığının nasıl değiştiğini gösterir.
        Harman, piyasa verisine logit ölçeğinde %15 model katkısı uygular.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {[a.home, a.away].map((t, i) => (
          <div key={i} className="bg-sunken rounded-lg p-3">
            <h3 className="font-semibold">{e.names[i]}</h3>
            <p className="text-sm">
              Elo {t.elo} · {t.n} maç
            </p>
            <p className="text-sm">Gol beklentisi {num(a.goals[i])}</p>
            <p className="t-meta mt-1">
              {t.xg_n ? 'Geçmiş xG ' + num(t.xg) + ' (' + t.xg_n + ' maç)' : 'Geçmiş xG eksik'}
              <br />
              Son maç {fmtShortDate(t.last)}
            </p>
          </div>
        ))}
      </div>
      <p className="text-sm">
        2,5 üst <b>{pct(a.over, 1)}</b> · Karşılıklı gol <b>{pct(a.btts, 1)}</b>
      </p>
      <div className="flex justify-between gap-2">
        {a.scores.map(([s, v]) => (
          <div className="flex-1 text-center border border-line rounded-lg p-2" key={s}>
            <strong>{s}</strong>
            <div className="t-meta">{pct(v, 1)}</div>
          </div>
        ))}
      </div>
      <p className="t-meta">
        Lig geçmişi {a.league_n} maç · {[...new Set([...a.home.sources, ...a.away.sources])].join(' · ')}
        . Simülasyon ile analitik hesap arasındaki en büyük fark {num(100 * a.gap, 2)} yüzde puan.
      </p>
    </div>
  );
}

export function Board({
  day,
  status,
  initial,
  details,
}: {
  details?: MatchContext;
  day: LabDay;
  status: LabStatus;
  initial?: string;
}) {
  const [q, setQ] = useState('');
  const [id, setId] = useState(initial ?? '');
  const fold = (s: string) =>
    s
      .toLocaleLowerCase('tr')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i');
  const all = Object.entries(day.rows).sort(([, a], [, b]) => a.kickoff.localeCompare(b.kickoff));
  const list = all.filter(([, e]) => fold(e.names.join(' ') + ' ' + e.league).includes(fold(q.trim())));
  const active = list.find(([k]) => k === id) ?? list[0];
  return (
    <div className="space-y-4">
      <div className="bg-[#132b46] rounded-xl px-5 py-5 text-white">
        <div className="uppercase text-xs tracking-widest text-[#84ebd3] font-semibold">
          OZBET · MBS 1 · {fmtShortDate(day.day)}
        </div>
        <h1 className="display text-4xl font-bold mt-2">Simülasyon laboratuvarı</h1>
        <p className="mt-2 text-sm text-[#dae6f5]">
          {day.mode === 'replay'
            ? 'Arşivden yeniden hesaplandı. Maç öncesi kayıt sayılmaz.'
            : 'Başlamadan en az 60 dakika önce sabitlenmiş ilk kayıtlar.'}{' '}
          Sanal test · Mevcut seçimleri etkilemez.
        </p>
      </div>
      <div className="grid md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-4 items-start">
        <section className="panel p-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="h-section">Maç incelemesi</h2>
            <span className="t-meta">
              {list.length} / {all.length} maç
            </span>
          </div>
          <input
            type="search"
            className="bg-sunken w-full tap rounded-lg px-3 mt-3"
            aria-label="Takım veya lig ara"
            placeholder="Takım veya lig ara"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {active ? (
            <>
              <select
                className="bg-surface tap px-2 rounded-lg border border-line w-full my-3"
                aria-label="Maç seç"
                value={active[0]}
                onChange={(e) => setId(e.target.value)}
              >
                {list.map(([k, e]) => (
                  <option key={k} value={k}>
                    {fmtTime(e.kickoff)} · {e.names.join(' – ')}
                  </option>
                ))}
              </select>

              {details?.day === day.day && details.rows[active[0]]?.base_at === active[1].at && (
                <Extra
                  key={'extra' + active[0]}
                  r={details.rows[active[0]]}
                  lg={active[1].league}
                  blend={active[1].blend}
                  research={status.research}
                />
              )}
              <div className="border-t border-line pt-3 mt-4">
                <h2 className="h-section mb-2">REV04 · Temel simülasyon</h2>
                <Sample e={active[1]} key={active[0]} />
              </div>
            </>
          ) : (
            <p className="mt-4">
              {q ? 'Aramayla eşleşen maç yok.' : 'Yeterli geçmişe sahip kayıt yok.'}
            </p>
          )}
        </section>
        <aside className="space-y-4 min-w-0">
          {status.research && <ResearchCard research={status.research} />}
          <section className="panel p-4">
            <h2 className="h-section mb-2">REV04 · İleriye dönük test</h2>
            <Metrics r={status.forward} />
          </section>
          {status.historical && (
            <section className="panel p-4">
              <h2 className="h-section mb-1">Geçmiş karşılaştırması</h2>
              <p className="t-meta">
                {fmtShortDate(status.historic_day!)} öncesi 30 gün. Aynı maçlarda sonradan hesaplandı. Bu
                ölçüm kalıcı üstünlük veya getiri göstermez.
              </p>
              <Metrics r={status.historical} />
            </section>
          )}
          <section className="panel p-4">
            <h2 className="h-section">Veri kontrolü</h2>
            <p className="t-meta mt-1">
              {fmtShortDate(status.asof)} · Kaynak satırları örtüşebilir. xG en az 31 gün gecikmeli.
            </p>
            {[
              ['XG Mind', 'https://github.com/ddzyx/xgmind-football-xg-dataset'],
              ['OpenFootball', 'https://github.com/openfootball/football.json'],
              ['OpenLigaDB', 'https://www.openligadb.de/'],
            ].map(([s, url]) => {
              const rows = status.health.filter((r) => r.source === s);
              return (
                <div key={s} className="flex justify-between border-b border-line py-2">
                  <a className="text-accent underline" href={url}>
                    {s}
                  </a>
                  <span>{rows.reduce((n, r) => n + r.n, 0).toLocaleString('tr-TR')} satır</span>
                </div>
              );
            })}
            <details className="mt-3">
              <summary className="cursor-pointer font-semibold">Dosya durumu</summary>
              {status.health.map((h) => (
                <p key={h.file} className="t-meta mt-1">
                  {h.file} · {h.error ?? h.n + ' kayıt · ' + (h.last ?? '—')}
                </p>
              ))}
            </details>
            <p className="mt-3 text-sm">
              Son 30 günde {status.counts.candidate ?? 0} tek kaynaklı aday, {status.counts.time ?? 0}{' '}
              saat uyuşmazlığı ve {status.counts.excluded ?? 0} dışlanan kayıt var. Adaylar karneye
              eklenmedi.
            </p>
            <p className="t-meta mt-3">
              Türetilmiş analiz · XG Mind / QiuXiaoCe{' '}
              <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>{' '}
              · OpenFootball CC0 · OpenLigaDB{' '}
              <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/">
                ODbL
              </a>
              .
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function Lab() {
  const { date, id } = useParams();
  const status = useJson<LabStatus>('lab/status.json');
  const info = useJson<MatchContext>('context/' + date + '.json');
  const day = useJson<LabDay>('lab/' + date + '.json');
  if (day.state === 'loading' || status.state === 'loading') return <Loading />;
  if (id && day.state === 'ready' && day.data.day === date && !day.data.rows[id])
    return (
      <section className="panel p-4">
        <h1 className="h-section">Bu maç için kayıt yok</h1>
        <p className="my-3">Güvenilir geçmiş veya maç öncesi veri koşulları sağlanmadı.</p>
        <Link className="text-accent" to={'/lab/' + date}>
          Günün diğer simülasyonları →
        </Link>
      </section>
    );
  return (
    <>
      <div className="flex flex-wrap gap-3 items-center mb-3">
        <Link className="text-accent font-semibold" to="/">
          ← Bülten
        </Link>
        {status.state === 'ready' &&
          Object.keys(status.data.days).map((d) => (
            <Link key={d} className="chip" aria-pressed={date === d} to={'/lab/' + d}>
              {fmtShortDate(d)}
            </Link>
          ))}
      </div>
      {day.state === 'ready' && day.data.day === date && status.state === 'ready' ? (
        <Board
          details={info.state === 'ready' ? info.data : undefined}
          key={date + '-' + id}
          day={day.data}
          status={status.data}
          initial={id}
        />
      ) : (
        <p>Bu tarih için laboratuvar kaydı yok.</p>
      )}
    </>
  );
}
