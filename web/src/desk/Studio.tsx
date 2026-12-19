import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, Download, ArrowLeftRight, NotebookPen, ChevronRight } from 'lucide-react';
import { fmtTime, odd, pct, fmtDateTime } from '../lib/format';
import { readLS } from '../lib/storage';
import type { Match, MarketKey } from '../lib/types';
import type { BoardProps } from './Board';
import { clean, openMatch, title, shortTitle, groups, stamp, folded } from './engine';
import { download, csv, calendar, points } from './metrics';
import { Kit } from './Kits';
export function Studio({ matches, now, peek, favorites, data }: { matches: Match[] } & BoardProps) {
  const rows = matches.filter((m) => clean(m) && !m.identity_conflict && !m.score_conflict);
  const next = rows.filter((m) => openMatch(m, now));
  const [fav, setFav] = useState(false),
    [query, set] = useState('');
  const [a, A] = useState(''),
    [b, B] = useState(''),
    [k, key] = useState<MarketKey>('O2.5');
  const pool = (next.length ? next : rows).filter(
    (m) => (!fav || favorites.includes(m.id)) && folded(title(m) + m.league_name).includes(folded(query)),
  );
  const left = pool.find((m) => m.id === a) || pool[0],
    right = pool.find((m) => m.id === b && m !== left) || pool.find((m) => m !== left);
  const pair = [left, right].filter((m):m is Match=>!!m);
  return (
    <section className="studio">
      <div className="spaced">
        <Link className="inklink" to={'/gun/' + data.date}>
          <ArrowLeft size={16} />
          Bülten
        </Link>
        <button
          className="secondary"
          disabled={!pair.length}
          onClick={() =>
            download(
              'ozbet-' + data.date + '.csv',
              csv([
                ['Maç', 'Saat', 'Pazar', 'Model', 'Oran', 'Ev gol beklentisi', 'Konuk gol beklentisi'],
                ...pair.map((m) => [
                  title(m),
                  fmtTime(m.kickoff),
                  shortTitle(k),
                  pct(m.model?.probs[k], 1),
                  odd(m.odds?.[k]),
                  odd(m.model?.lambda_home),
                  odd(m.model?.lambda_away),
                ]),
              ]),
            )
          }
        >
          <Download size={16} />
          CSV indir
        </button>
      </div>
      <div className="sheet studioBar">
        <input
          className="search"
          aria-label="Karşılaştırmada ara"
          placeholder="Takım veya lig"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        <label>
          <input type="checkbox" checked={fav} onChange={() => setFav(!fav)} /> Takip ettiklerim
        </label>
        <select aria-label="Karşılaştırma pazarı" value={k} onChange={(e) => key(e.target.value as MarketKey)}>
          {Object.values(groups)
            .flat()
            .map((v) => (
              <option value={v} key={v}>
                {shortTitle(v)}
              </option>
            ))}
        </select>
      </div>
      <p className="hint">
        {pool.length} {next.length ? 'yaklaşan' : ''} maç · Yalnızca takım modeli olan karşılaşmalar. Forma
        renkleri temsilidir.
      </p>
      {!pool.length ? (
        <div className="sheet blank">Bu filtreye uygun maç yok.</div>
      ) : (
        <>
          <div className="duo">
            {pair.map((m, i) => (
              <select
                key={i}
                aria-label={i ? 'İkinci maç' : 'Birinci maç'}
                value={m.id}
                onChange={(e) => (i ? B : A)(e.target.value)}
              >
                {pool.map((x) => (
                  <option key={x.id} value={x.id} disabled={i === 1 && x === left}>
                    {fmtTime(x.kickoff)} · {title(x)}
                  </option>
                ))}
              </select>
            ))}
          </div>
          {right && (
            <button
              className="inklink swap"
              onClick={() => {
                A(right.id);
                B(left.id);
              }}
            >
              <ArrowLeftRight size={16} />
              Yer değiştir
            </button>
          )}
          <div className="duo">
            {pair.map((m) => (
              <Card m={m} k={k} key={m.id} now={now} peek={peek} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
function Card({ m, k, peek, now }: { m: Match; k: MarketKey; peek: BoardProps['peek']; now: number }) {
  const model = m.model!,
    p = model.probs[k],
    o = m.odds?.[k],
    fair = m.market?.implied?.[k];
  const series = (m.odds_history || [])
    .filter((r) => Date.parse(r.t) < Date.parse(m.kickoff) && Number(r[k]) > 1)
    .sort((x, y) => Date.parse(x.t) - Date.parse(y.t));
  const values = series.map((x) => Number(x[k])),
    initial = values[0],
    last = values[values.length - 1];
  const id = 'oz-note-' + m.id;
  const [note, edit] = useState(() => readLS(id, '')),
    [status, show] = useState('');
  const fields = [
    ['Model', pct(p, 1)],
    ['Marjsız piyasa', pct(fair, 1)],
    ['Başa baş', pct(o && o > 1 ? 1 / o : null, 1)],
    ['Oran', odd(o)],
  ];
  return (
    <article className="sheet study">
      <div className="spaced">
        <small>
          {m.league_name} · {fmtTime(m.kickoff)}
        </small>
        <button className="inklink" onClick={() => peek(m)}>
          Özet <ChevronRight size={16} />
        </button>
      </div>
      <h2>{title(m)}</h2>
      <div className="strip">
        {fields.map(([name, value]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <h3>Gol beklentisi</h3>
      {[m.home.name, m.away.name].map((name, i) => {
        const v = i ? model.lambda_away : model.lambda_home;
        return (
          <div key={i} className="meter">
            <Kit small name={name} away={!!i} />
            <b>{name}</b>
            <div>
              <i
                style={{
                  width: Math.min(100, (v / Math.max(3, model.lambda_home, model.lambda_away)) * 100) + '%',
                }}
              />
            </div>
            {odd(v)}
          </div>
        );
      })}
      <div className="spaced muted">
        <small>Toplam beklenti</small>
        <b>{odd(model.lambda_home + model.lambda_away)}</b>
      </div>
      <h3>Oran seyri · {shortTitle(k)}</h3>
      {last && series.length >= 2 ? (
        <>
          <div className="spaced">
            <b>
              {odd(initial)} → {odd(last)}
            </b>
            <span>{pct(last / initial - 1, 1)} değişim</span>
          </div>
          <svg
            className="trend14"
            role="img"
            aria-label="Oran grafiği"
            viewBox="0 0 300 66"
            preserveAspectRatio="none"
          >
            <path d="M0 33H300" stroke="var(--stroke)" strokeDasharray="4 3" />
            <polyline
              points={points(values)}
              fill="none"
              stroke="var(--green)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
          <div className="spaced">
            <small>En düşük {odd(Math.min(...values))}</small>
            <small>En yüksek {odd(Math.max(...values))}</small>
          </div>
          <details>
            <summary>{series.length} oran kaydı</summary>
            {series.map((x, i) => (
              <div key={i} className="spaced">
                <small>{fmtDateTime(x.t)}</small>
                {odd(x[k])}
              </div>
            ))}
          </details>
        </>
      ) : (
        <p className="meta">Grafik için en az iki kayıt gerekiyor.</p>
      )}
      <small>Son bülten oranı {fmtDateTime(stamp(m))} TSİ</small>
      <h3 className="inlineFlex">
        <NotebookPen size={17} />
        Maç notum
      </h3>
      <textarea
        value={note}
        placeholder="Kadro, form veya maç öncesi gözlemin…"
        maxLength={600}
        onChange={(e) => {
          edit(e.target.value);
          try {
            localStorage.setItem(id, JSON.stringify(e.target.value));
            show('Bu cihazda kaydedildi');
          } catch {
            show('Depolama kapalı');
          }
        }}
      />
      <small aria-live="polite">{status}</small>
      {openMatch(m, now) && (
        <button
          className="secondary full"
          onClick={() => download('ozbet-' + m.code + '.ics', calendar(m, Date.now()), 'text/calendar')}
        >
          <CalendarPlus size={17} />
          Takvime ekle · 15 dk önce uyar
        </button>
      )}
    </article>
  );
}
