import type { Match } from './types';

export type Outcome = '1' | 'X' | '2';
const keys: Outcome[] = ['1', 'X', '2'];
export function upcoming(m: Match, now = Date.now()): boolean {
  return m.status === 'scheduled' && !m.result && !m.identity_conflict && !m.score_conflict &&
    Date.parse(m.kickoff) > now && !(m.flags ?? []).some(x => /güncellenemedi|başladı\/bitti/.test(x));
}

export function published(m: Match, key: string) {
  return keys.includes(key as Outcome) ? m.forecast?.probs[key as Outcome] : undefined;
}

export function quote(m: Match) {
  const f = m.forecast;
  if (m.mbs !== 1 || !f || !keys.includes(f.outcome)) return null;
  if (!keys.every(k => Number.isFinite(m.odds?.[k]) && m.odds![k]! > 1 &&
                       f.probs?.[k] >= 0 && f.probs[k] <= 1)) return null;
  if (!(f.p > 0 && f.p === f.probs[f.outcome]) ||
      Math.abs(keys.reduce((v, k) => v + f.probs[k], 0) - 1) >= .001 ||
      keys.some(k => f.probs[k] > f.p)) return null;
  const k = f.outcome, price = m.odds![k]!, ev = Math.round((f.p * price - 1) * 1e6) / 1e6;
  const sharp = m.sharp;
  const ref = sharp && keys.every(key => sharp.fair?.[key] >= 0 && sharp.fair[key] <= 1) &&
    Math.abs(keys.reduce((s, key) => s + sharp.fair[key], 0) - 1) < .001 ? sharp.fair[k] : null;
  const track = !!(m.pick?.market === k && m.pick.odds === price && ev > 0 &&
    ref != null && sharp && ['avg', 'betfair'].includes(sharp.source) && sharp.edge?.[k] > 0 && !(m.flags ?? []).some(x => x.includes('veri hatası')));
  return { m, k, p: f.p, price, ev, threshold: 1 / price, ref, track };
}
export type Quote = NonNullable<ReturnType<typeof quote>>;

export function eligible(matches: Match[], now: number) {
  const seen = new Set<string>(), dups = new Set<string>();
  const ids = (m: Match) => [m.id, ...(m.code ? ['C' + m.code] : [])];
  for (const m of matches) {
    for (const id of ids(m)) {
      if (seen.has(id)) dups.add(id);
      seen.add(id);
    }
  }
  return matches.flatMap(m => {
    if (ids(m).some(id => dups.has(id)) || !upcoming(m, now)) return [];
    const q = quote(m);
    return q ? [q] : [];
  }).sort((a, b) => b.p - a.p || a.m.id.localeCompare(b.m.id));
}

/** Bağımsız tek maçlara birer sanal birim. Aynı kuruş toplamına ulaşan durumları birleştir.
 * Kâr eşiğine eşit toplam ayrı tutulur. Girdi en çok 16 ayrı maçtır. */
export function distribution(rows: {p:number;price:number}[], shift = 0) {
  if (!rows.length || rows.length > 16 || !Number.isFinite(shift)) return null;
  let states = new Map([[0, 1]]), expected = 0;
  for (const row of rows) {
    if (!Number.isFinite(row.price) || row.price <= 1 || !(row.p >= 0 && row.p <= 1)) return null;
    const p = Math.min(1, Math.max(0, row.p + shift)), cents = Math.round(row.price * 100);
    expected += p * cents / 100 - 1;
    const next = new Map<number, number>();
    for (const [gross, mass] of states) {
      next.set(gross, (next.get(gross) ?? 0) + (1 - p) * mass);
      next.set(gross + cents, (next.get(gross + cents) ?? 0) + p * mass);
    }
    states = next;
  }
  let loss = 0, even = 0, gain = 0, cum = 0, q05: number | null = null, q95: number | null = null;
  const total = 100 * rows.length;
  for (const [cents, mass] of [...states.entries()].sort(([a], [b]) => a - b)) {
    if (cents < total) loss += mass;
    else if (cents > total) gain += mass;
    else even += mass;
    cum += mass;
    if (q05 == null && cum >= .05) q05 = (cents - total) / 100;
    if (q95 == null && cum >= .95) q95 = (cents - total) / 100;
  }
  return { loss, even, gain, expected, q05, q95 };
}
