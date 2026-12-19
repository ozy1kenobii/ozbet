import { Insight, uncertainty } from './Insights17';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { fmtDateTime, fmtTime, odd, pct } from '../lib/format';
import { useCoupon } from '../lib/coupon';
import type { Match, MarketKey } from '../lib/types';
import type { BoardProps } from './Board';
import { clean, folded, openMatch, reason, shortTitle, stamp, title, groups, freshLimit } from './engine';
import { Kit } from './Kits';
import { route } from './Tickets';

const flags: Record<string, string> = {
  TR: '🇹🇷',
  ENG: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  ESP: '🇪🇸',
  ITA: '🇮🇹',
  GER: '🇩🇪',
  FRA: '🇫🇷',
  NED: '🇳🇱',
  POR: '🇵🇹',
  BEL: '🇧🇪',
  GRE: '🇬🇷',
  SCO: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  AUT: '🇦🇹',
  SUI: '🇨🇭',
};
function Favor({ m, favorites, star }: { m: Match } & Pick<BoardProps, 'favorites' | 'star'>) {
  const set = favorites.includes(m.id);
  return (
    <button
      className="symbol fav"
      onClick={() => star(m)}
      aria-label={title(m) + ' takibi'}
      aria-pressed={set}
    >
      <Star fill={set ? 'currentColor' : 'none'} />
    </button>
  );
}
function Odds({ m, market, day, now }: { m: Match; market: MarketKey; day: string; now: number }) {
  const { has, add, remove } = useCoupon();
  const price = m.odds?.[market],
    active = has(m.id, market);
  const age = now - Date.parse(stamp(m));
  const stale = !Number.isFinite(age) || age < 0 || age > freshLimit;
  const invalid =
    stale || !openMatch(m, now) || !price || price <= 1 || m.identity_conflict || m.score_conflict;
  const label = shortTitle(market);
  return (
    <button
      className="quote"
      disabled={!!invalid && !active}
      title={stale ? 'Eski veya tarihsiz oran' : label}
      aria-label={title(m) + ' ' + label + ' ' + odd(price)}
      aria-pressed={active}
      onClick={() => {
        if (active) remove(m.id + '|' + market);
        else if (openMatch(m, Date.now()) && Date.now() - Date.parse(stamp(m)) <= freshLimit && !invalid)
          add(m, day, market);
      }}
    >
      {price && price > 1 ? odd(price) : '–'}
    </button>
  );
}
export function MatchList({
  matches,
  saved = false,
  ...ctx
}: BoardProps & { matches: Match[]; saved?: boolean }) {
  const { now, peek, data } = ctx;
  const [filterTime, setWhen] = useState<string | null>(null);
  const when = filterTime ?? (saved || !matches.some((m) => openMatch(m, now)) ? 'Tümü' : 'Yaklaşan');
  const [search, set] = useState(''),
    [league, filter] = useState(''),
    [extra, expand] = useState(false);
  const [only, setOnly] = useState(false),
    [stat, serious] = useState(false),
    [timer, soon] = useState(false);
  const [market, switchTo] = useState('Maç sonucu'),
    [limit, more] = useState(24);
  const [quality, qualitySet] = useState('');
  const [shut, toggle] = useState<string[]>([]);
  const keys = groups[market];
  const leagues = useMemo(
    () => [...new Set(matches.map((m) => m.league_name))].sort((a, b) => a.localeCompare(b, 'tr')),
    [matches],
  );
  const all = matches.filter(
    (m) =>
      (!quality ||
        (quality === 'high'
          ? clean(m) && m.model?.data_quality === 'high'
          : (uncertainty(m) ?? 0) >= 0.95)) &&
      (!only || m.mbs === 1) &&
      (!stat || clean(m)) &&
      (!timer || (openMatch(m, now) && Date.parse(m.kickoff) - now <= 7200000)) &&
      (!league || league === m.league_name) &&
      (!search || folded(title(m) + m.league_name + m.code).includes(folded(search))) &&
      (when === 'Tümü' || (when === 'Yaklaşan' ? openMatch(m, now) : m.status === 'finished' && !!m.result)),
  );
  const grouped = new Map<string, Match[]>();
  for (const m of all.slice(0, limit)) {
    const key = m.league + '-' + m.league_name;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(m);
  }
  const count = Number(!!quality) + Number(only) + Number(stat) + Number(timer) + Number(!!league);
  function reset() {
    set('');
    qualitySet('');
    setOnly(false);
    serious(false);
    soon(false);
    filter('');
    setWhen('Tümü');
    switchTo('Maç sonucu');
    toggle([]);
    more(24);
  }
  return (
    <section className="fixtures">
      <div className="spaced">
        <h2>
          {saved ? 'İzlediğim maçlar' : 'Maçlar'} <span className="count">{all.length}</span>
        </h2>
        <div className="tabs">
          {['Yaklaşan', 'Tümü', 'Bitenler'].map((k) => (
            <button
              key={k}
              aria-pressed={when === k}
              onClick={() => {
                setWhen(k);
                more(24);
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            placeholder="Takım, lig, kod"
            aria-label="Takım, lig veya kod ara"
            value={search}
            onChange={(e) => {
              set(e.target.value);
              more(24);
            }}
          />
          {search && (
            <button onClick={() => set('')} aria-label="Aramayı temizle">
              <X size={16} />
            </button>
          )}
        </label>
        <select aria-label="Oran türü" value={market} onChange={(e) => switchTo(e.target.value)}>
          {Object.keys(groups).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          aria-label="Filtreler"
          className="secondary"
          aria-expanded={extra}
          onClick={() => expand(!extra)}
        >
          <SlidersHorizontal size={17} />
          <span>Filtrele</span>
          {count > 0 && <b>{count}</b>}
        </button>
      </div>
      {extra && (
        <div className="options">
          <select value={league} aria-label="Lig seç" onChange={(e) => filter(e.target.value)}>
            <option value="">Tüm ligler</option>
            {leagues.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <select
            aria-label="Veri ve belirsizlik"
            value={quality}
            onChange={(e) => qualitySet(e.target.value)}
          >
            <option value="">Tüm modeller</option>
            <option value="high">Yüksek kalite</option>
            <option value="entropy">Belirsizlik ≥ 95</option>
          </select>
          <label>
            <input type="checkbox" checked={only} onChange={() => setOnly(!only)} />
            MBS 1
          </label>
          <label>
            <input type="checkbox" checked={stat} onChange={() => serious(!stat)} />
            Takım modeli
          </label>
          <label>
            <input type="checkbox" checked={timer} onChange={() => soon(!timer)} />
            İlk 2 saat
          </label>
          <button className="inklink" onClick={reset}>
            Sıfırla
          </button>
        </div>
      )}
      {!all.length && (
        <div className="sheet blank">
          <Search />
          <h3>{saved && !matches.length ? 'Henüz maç seçmedin' : 'Eşleşen maç yok'}</h3>
          {saved && !matches.length ? (
            <Link to={'/gun/' + data.date} className="inklink">
              Bültene git
            </Link>
          ) : (
            <button className="inklink" onClick={reset}>
              Tüm maçları göster
            </button>
          )}
        </div>
      )}
      {[...grouped].map(([k, ms]) => {
        const m0 = ms[0],
          flag = flags[m0.league.replace(/\d+$/, '')] || '⚽',
          closed = shut.includes(k);
        return (
          <div className="sheet league" key={k} style={{ '--n': keys.length } as React.CSSProperties}>
            <button
              className="groupTop rowgrid"
              aria-expanded={!closed}
              onClick={() => toggle(closed ? shut.filter((u) => u !== k) : [...shut, k])}
            >
              <span className="inlineFlex">
                <span aria-hidden="true" className="flag">
                  {flag}
                </span>
                {m0.league_name}
              </span>
              {keys.map((m) => (
                <span className="colname" key={m}>
                  {m.length === 1 ? m : shortTitle(m).replace(/^\d,5 /, '')}
                </span>
              ))}
              <ChevronDown className={closed ? 'rotate' : ''} size={16} />
            </button>
            {!closed &&
              ms.map((m) => {
                const up = openMatch(m, now);
                return (
                  <div key={m.id} className="event rowgrid">
                    <div className="eventLeft">
                      <Favor m={m} {...ctx} />
                      <button className="eventName" onClick={() => peek(m)} aria-label={'İncele ' + title(m)}>
                        <span className="when">
                          <time>{fmtTime(m.kickoff)}</time>
                          <small>
                            {m.score_conflict || m.identity_conflict
                              ? 'Kontrol'
                              : m.result
                                ? 'Bitti'
                                : !up
                                  ? 'Başladı'
                                  : m.mbs
                                    ? 'MBS ' + m.mbs
                                    : ''}
                          </small>
                        </span>
                        <span className="teams">
                          {[m.home.name, m.away.name].map((v, i) => (
                            <span key={i}>
                              <Kit name={v} away={!!i} small />
                              <span>{v}</span>
                            </span>
                          ))}
                        </span>
                      </button>
                    </div>
                    {up ? (
                      keys.map((key) => <Odds key={key} m={m} market={key} now={now} day={data.date} />)
                    ) : (
                      <strong className="score">
                        {m.result && !m.score_conflict && !m.identity_conflict
                          ? m.result.ft.join(' – ')
                          : 'Sonuç bekleniyor'}
                      </strong>
                    )}
                    <button className="detail" onClick={() => peek(m)} aria-label={title(m) + ' özeti'}>
                      <ChevronRight size={17} />
                    </button>
                  </div>
                );
              })}
          </div>
        );
      })}
      {all.length > limit && (
        <button className="secondary full" onClick={() => more(limit + 24)}>
          Daha fazla maç · {all.length - limit} <ChevronDown size={16} />
        </button>
      )}
    </section>
  );
}

export function Preview({ match: m, close, ...ctx }: BoardProps & { match: Match; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data, now } = ctx;
  useEffect(() => {
    const el = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  const pb = m.model?.probs;
  const why = reason(m, now);
  const [kind, pick] = useState('Maç sonucu');
  return (
    <dialog
      ref={dialog}
      className="preview"
      aria-label="Hızlı maç analizi"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="inside">
        <div className="spaced">
          <span className="meta">
            {m.league_name} · {fmtTime(m.kickoff)} TSİ
          </span>
          <div className="inlineFlex">
            <Favor m={m} {...ctx} />
            <button className="symbol" aria-label="Analizi kapat" onClick={close}>
              <X />
            </button>
          </div>
        </div>
        <h2>{title(m)}</h2>
        {m.result && !m.score_conflict && !m.identity_conflict && (
          <strong>Maç sonu {m.result.ft.join(' – ')}</strong>
        )}
        {why && (
          <div className="signal">
            <CircleAlert size={16} />
            {why} · Hazır kupon dışında
          </div>
        )}
        {pb && (
          <>
            <div className="spaced">
              <h3>{clean(m) ? 'Takım modeli' : 'Piyasa tahmini'}</h3>
              {m.model?.sims && <small>{m.model.sims.toLocaleString('tr-TR')} simülasyon</small>}
            </div>
            <div className="distribution">
              {(['1', 'X', '2'] as MarketKey[]).map((k, i) => (
                <div
                  key={k}
                  style={{
                    width: (pb[k] ?? 0) * 100 + '%',
                    background: ['#0c8863', '#aab6bd', '#575fb0'][i],
                  }}
                />
              ))}
            </div>
            <div className="spaced meta">
              {(['1', 'X', '2'] as MarketKey[]).map((k, i) => (
                <span key={k}>
                  {['Ev', 'Beraberlik', 'Konuk'][i]} <b>{pct(pb[k])}</b>
                </span>
              ))}
            </div>
          </>
        )}
        <div className="spaced">
          <h3>Oranlar</h3>
          <select aria-label="Analiz türü" value={kind} onChange={(e) => pick(e.target.value)}>
            {Object.keys(groups).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <div className="compare">
          <div>
            <span>Seçim</span>
            <span>Model</span>
            <span>Başa baş</span>
            <span>Oran</span>
          </div>
          {groups[kind].map((k) => (
            <div key={k}>
              <b>{shortTitle(k)}</b>
              <span>{pct(pb?.[k], 1)}</span>
              <span>{pct((m.odds?.[k] ?? 0) > 1 ? 1 / m.odds![k]! : null, 1)}</span>
              <Odds day={data.date} m={m} market={k} now={now} />
            </div>
          ))}
        </div>
        <small>
          {stamp(m) ? 'Oran kaydı ' + fmtDateTime(stamp(m)) + ' TSİ' : 'Oran saati bilinmiyor'} ·{' '}
          {m.code || 'Kod yok'}
        </small>
        <Insight key={m.id} m={m} />
        <Link className="primary full" to={route(data.date, m.id)}>
          Tüm analiz ve kadrolar <ArrowRight size={16} />
        </Link>
      </div>
    </dialog>
  );
}
