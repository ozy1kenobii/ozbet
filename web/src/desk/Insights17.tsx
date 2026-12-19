import { Archive18 } from './Review18';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight } from 'lucide-react';
import { useScorecard } from '../lib/data';
import type { Match, TeamStats } from '../lib/types';
import { clean, reason } from './engine';
import { fmtDateTime, fmtTime, pct } from '../lib/format';
const three = ['1', 'X', '2'] as const;
const num = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
export function uncertainty(m: Match) {
  const p = three.map((k) => m.model?.probs[k] ?? NaN);
  if (!p.every((x) => x >= 0 && x <= 1) || Math.abs(p.reduce((v, a) => v + a, 0) - 1) > 0.01) return null;
  return -p.reduce((v, a) => (a ? v + a * Math.log(a) : v), 0) / Math.log(3);
}
export function Pulse({ ms, now }: { ms: Match[]; now: number }) {
  const sc = useScorecard(),
    s = sc.state === 'ready' ? sc.data : null;
  const qualified = ms.filter((m) => !reason(m, now)).length;
  const bins = s?.calibration?.filter((b) => b.n > 0) ?? [],
    total = bins.reduce((t, b) => t + b.n, 0);
  return (
    <section className="pulse17 sheet">
      <div className="strip17">
        <span>
          <Activity size={17} /> OZBET 18 · {fmtTime(new Date(now).toISOString())} TSİ
        </span>
        <Link to="/model17">
          Model laboratuvarı <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="counts17">
        {[
          [ms.length, 'Karşılaşma'],
          [ms.filter((m) => m.model).length, 'Modelli maç'],
          [ms.filter((m) => clean(m) && !m.score_conflict && !m.identity_conflict).length, 'Takım modeli'],
          [qualified, 'Ön eleme • MBS 1'],
        ].map(([n, t]) => (
          <div key={t}>
            <b>{n}</b>
            <span>{t}</span>
          </div>
        ))}
      </div>
      <details>
        <summary>
          Arşiv karnesi ·{' '}
          {s?.overall?.n
            ? pct(s.overall.hit_rate, 1) + ' isabet / ' + s.overall.n + ' seçim'
            : sc.state === 'loading'
              ? 'Yükleniyor'
              : 'Veri yok'}
        </summary>
        {s && (
          <>
            <p>
              {fmtDateTime(s.generated_at)} · Eski seçim arşivi. REV17 deneyi ayrı tutulur. Getiri{' '}
              {pct(s.overall.roi, 1)}.
            </p>
            <div className="counts17">
              {[7, 30, 90].map((days) => {
                const from = Date.parse(s.generated_at.slice(0, 10)) - (days - 1) * 86400000;
                const a = s.recent.filter(
                  (r) => Date.parse(r.date) >= from && r.date <= s.generated_at.slice(0, 10),
                );
                const limited =
                  s.recent.length < s.overall.n &&
                  s.recent.length > 0 &&
                  Date.parse(s.recent[s.recent.length - 1].date) >= from;
                return (
                  <div key={days}>
                    <b>{a.length ? a.filter((r) => r.won).length + ' / ' + a.length : '—'}</b>
                    <span>
                      {days} gün{limited ? ' · kısmi' : ''}
                    </span>
                  </div>
                );
              })}
              <div>
                <b>
                  {total
                    ? pct(bins.reduce((t, b) => t + b.n * Math.abs(b.predicted - b.observed), 0) / total, 1)
                    : '—'}
                </b>
                <span>Kalibrasyon farkı</span>
              </div>
            </div>
            <p>
              Doğru / sonuçlanan seçim. Dönemler karne tarihinden geriye son {s.recent.length} kayıtla
              sınırlı. Kalibrasyon farkı, arşivdeki olasılık dilimlerinin ağırlıklı mutlak sapmasıdır.{' '}
              <Link to="/karne">Karneyi aç ↗</Link>
            </p>
          </>
        )}
      </details>
    </section>
  );
}
function TeamLine({ t, name, venue }: { t: TeamStats; name: string; venue: boolean }) {
  const f = (venue ? t.venue_form : t.form)?.slice(0, 10) ?? [];
  const avg = (a: typeof f) => a.reduce((v, x) => v + (x === 'W' ? 3 : x === 'D' ? 1 : 0), 0) / a.length;
  const delta = f.length === 10 ? avg(f.slice(0, 5)) - avg(f.slice(5)) : null;
  return (
    <div className="team17">
      <b>{name}</b>
      <div className="run17">
        {f.map((x, i) => (
          <span key={i} className={'form' + x}>
            {{ W: 'G', D: 'B', L: 'M' }[x]}
          </span>
        ))}
      </div>
      <small>
        {f.length ? num(avg(f)) + ' puan/maç' : 'Form yok'}
        {delta != null ? ' · son 5 / önceki 5 farkı ' + (delta > 0 ? '+' : '') + num(delta) : ''}
      </small>
    </div>
  );
}
function ScoreCells({ mat }: { mat: number[][] }) {
  const cells = mat.flatMap((row, h) => row.map((p, a) => ({ h, a, p })));
  const peak = cells.reduce((v, x) => (x.p > v.p ? x : v), cells[0]);
  const [cursor, set] = useState(peak);
  if (!cursor || !peak) return null;
  return (
    <details>
      <summary>
        Skor haritası · {peak.h}–{peak.a} önde
      </summary>
      <p>Ev sahibi satırda, konuk sütunda. Hücreye dokunarak olasılığı incele.</p>
      <div
        className="matrix17"
        style={{ gridTemplateColumns: '18px repeat(' + mat[0].length + ',minmax(0,1fr))' }}
      >
        <span>↘</span>
        {mat[0].map((_, i) => (
          <b key={i}>{i}</b>
        ))}
        {mat.map((r, i) => (
          <div style={{ display: 'contents' }} key={i}>
            <b>{i}</b>
            {r.map((p, j) => (
              <button
                key={j}
                aria-pressed={cursor.h === i && cursor.a === j}
                aria-label={i + ' – ' + j + ' ' + pct(p, 2)}
                style={{ background: 'rgba(0,201,151,' + (0.04 + (0.42 * p) / (peak.p || 1)) + ')' }}
                onClick={() => set({ h: i, a: j, p })}
              >
                {p > 0 && p < 0.005 ? '<1' : Math.round(p * 100)}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p aria-live="polite">
        <b>
          {cursor.h}–{cursor.a} · {pct(cursor.p, 2)}
        </b>
        　Tablo dışı {pct(Math.max(0, 1 - cells.reduce((x, v) => x + v.p, 0)), 1)}
      </p>
    </details>
  );
}
export function Insight({ m }: { m: Match }) {
  const [venue, change] = useState(false);
  const md = m.model,
    stats = m.stats;
  const probs = three.map((k) => md?.probs[k] ?? 0),
    un = uncertainty(m);
  const prices = three.map((k) => m.odds?.[k] ?? 0),
    norm = prices.reduce((v, x) => v + 1 / x, 0);
  const favorite = probs[0] >= probs[2] ? 0 : 2;
  const names = [m.home.name, 'Beraberlik', m.away.name];
  const gap = prices.every((x) => x > 1) ? probs[favorite] - 1 / prices[favorite] / norm : null;
  const fields: [string, keyof TeamStats][] = [
    ['Atılan gol', venue ? 'venue_gf_avg' : 'gf_avg'],
    ['Yenilen gol', venue ? 'venue_ga_avg' : 'ga_avg'],
  ];
  if (!venue)
    fields.push(
      ['xG', 'xg_avg'],
      ['xGA', 'xga_avg'],
      ['Korner', 'corners_avg'],
      ['Kart puanı', 'cards_avg'],
      ['2,5 üst', 'o25_pct'],
      ['KG var', 'btts_pct'],
    );
  else fields.push(['Gol yemedi · maç', 'clean_sheets_venue']);
  return (
    <section className="insight17">
      <Archive18 m={m} />
      {md && un !== null && (
        <>
          <div className="top17">
            <div>
              Gol beklentisi
              <b>
                {num(md.lambda_home)} – {num(md.lambda_away)}
              </b>
            </div>
            <div>
              Belirsizlik / 100<b>{Math.round(un * 100)}</b>
            </div>
            <div>
              Veri düzeyi
              <b>
                {{ high: 'Yüksek', medium: 'Orta', low: 'Düşük', market: 'Piyasa' }[md.data_quality] ?? '—'}
              </b>
            </div>
          </div>
          <p>
            {names[favorite]} için puan kaybı olasılığı {pct(1 - probs[favorite], 1)}.{' '}
            {gap !== null && md.source !== 'piyasa'
              ? 'Takım modelinin galibiyet tahmini marjsız piyasa ile ' +
                num(Math.abs(gap) * 100) +
                ' puan ayrışıyor. '
              : ''}
            {md.source === 'piyasa' ? 'Olasılıklar oranlardan türetildi. ' : ''}
          </p>
          <small>
            Belirsizlik, 1-X-2 olasılıklarının normalize entropisidir. 100 üç sonucun eşit ağırlıkta olduğunu
            gösterir.
          </small>
          {!!md.score_matrix?.length && <ScoreCells mat={md.score_matrix} />}
        </>
      )}
      {stats ? (
        <details open>
          <summary>Takım karşılaştırması</summary>
          <div className="tabs">
            {['Genel', 'İç / dış saha'].map((x, i) => (
              <button key={x} aria-pressed={venue === !!i} onClick={() => change(!!i)}>
                {x}
              </button>
            ))}
          </div>
          <p>Soldan sağa en yeniden eskiye</p>
          <TeamLine t={stats.home} name={m.home.name} venue={venue} />
          <TeamLine t={stats.away} name={m.away.name} venue={venue} />
          {fields.map(([label, k]) => {
            const x = stats.home[k] as number | null,
              y = stats.away[k] as number | null;
            const fmt = k.endsWith('_pct') ? pct : num;
            return (
              <div className="bar17" key={k}>
                <span>{fmt(x)}</span>
                <div>
                  {label}
                  {x != null && y != null && x + y > 0 && (
                    <div>
                      <i style={{ width: (100 * x) / (x + y) + '%' }} />
                    </div>
                  )}
                </div>
                <span>{fmt(y)}</span>
              </div>
            );
          })}
          <p>
            Sol ev sahibi, sağ konuk. Çizgiler iki değerin paylarını gösterir. Çizgi yerine tire veri
            eksikliğini belirtir.
          </p>
        </details>
      ) : (
        <p>Takım istatistikleri alınamadı.</p>
      )}
    </section>
  );
}
