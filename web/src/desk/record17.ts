import { candidates, title, timeTR } from './engine';
import type { DayFile, MarketKey } from '../lib/types';
import { marketWins } from '../lib/markets';
const key = 'ozbet.audit17.1';
type Record17 = {
  id: string;
  day: string;
  start: string;
  fixture: string;
  code: string;
  p: number;
  market: MarketKey;
  price: number;
  version: string;
  stats: boolean;
  saved: string;
  model: string;
  ft?: string;
  hit?: number;
};
export function history17(): Record17[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(rows)
      ? rows.filter((x) => x && typeof x.p === 'number' && typeof x.saved === 'string')
      : [];
  } catch {
    return [];
  }
}
export function record17(day: DayFile, now: number) {
  if (
    location.protocol === 'file:' ||
    !Number.isFinite(Date.parse(day.generated_at)) ||
    Date.parse(day.generated_at) > now
  )
    return;
  const records = history17(),
    prev = JSON.stringify(records);
  const ids = new Map(records.map((x) => [x.id, x]));
  const counts = new Map<string, number>();
  for (const m of day.matches)
    for (const k of [m.id, m.code, title(m)]) if (k) counts.set(k, (counts.get(k) || 0) + 1);
  for (const m of day.matches) {
    if (
      !m.code ||
      m.identity_conflict ||
      m.score_conflict ||
      [m.id, m.code, title(m)].some((k) => counts.get(k) !== 1)
    )
      continue;
    const old = ids.get(m.id);
    if (old) {
      const ft = m.result?.ft;
      if (
        old.hit == null &&
        old.day === day.date &&
        old.fixture === title(m) &&
        old.code === m.code &&
        old.start === m.kickoff &&
        Date.parse(old.saved) < Date.parse(m.kickoff) &&
        Date.parse(m.kickoff) < now &&
        m.status === 'finished' &&
        ft?.length === 2 &&
        ft.every((v) => Number.isInteger(v) && v >= 0)
      ) {
        old.hit = Number(marketWins(old.market, ft[0], ft[1]));
        old.ft = ft.join('–');
      }
      continue;
    }
    if (
      day.date !== timeTR(now) ||
      timeTR(Date.parse(m.kickoff) || 0) !== day.date ||
      !['fixture', 'model', 'odds'].every((k) => Date.parse(m.provenance?.[k]?.t || '') <= now)
    )
      continue;
    const leg = candidates(m, now).sort((a, b) => b.p - a.p)[0];
    if (leg)
      records.push({
        id: m.id,
        day: day.date,
        start: m.kickoff,
        fixture: leg.fixture,
        code: m.code,
        p: leg.p,
        price: leg.price,
        market: leg.market,
        version: day.generated_at,
        stats: !!m.stats,
        saved: new Date(now).toISOString(),
        model: 'REV16',
      });
  }
  if (prev !== JSON.stringify(records))
    try {
      localStorage.setItem(key, JSON.stringify(records));
    } catch {
      console.warn('OZBET kayıt alanı dolu');
    }
}
