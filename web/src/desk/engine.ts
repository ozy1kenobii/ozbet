import { context18 } from './history18';
import { combinations, select, type Config } from './combo';
import { design, predict } from './calibrate';
import type { DayFile, Match, MarketKey } from '../lib/types';
import { marketWins, MARKET_LABELS } from '../lib/markets';

export type Mode = 'karma' | 'gol' | 'tek';
export type Leg = {
  id: string;
  code: string;
  fixture: string;
  start: string;
  label: string;
  market: MarketKey;
  family: string;
  price: number;
  model: number;
  fair: number;
  league?: string;
  grade?: string;
  teams?: string[];
  margin?: number;
  rev15?: boolean;
  archive18?: number;
  p: number;
  at: string;
};
export type Slip = { id: string; day: string; legs: Leg[]; price: number; p: number; mode: Mode };
export type Stored = Slip & { saved: number };
export const timeTR = (time: number) => new Date(time + 10800000).toISOString().slice(0, 10);
export const groups: Record<string, MarketKey[]> = {
  'Maç sonucu': ['1', 'X', '2'],
  'Toplam gol': ['U2.5', 'O2.5'],
  'Karşılıklı gol': ['BTTS_Y', 'BTTS_N'],
  '1,5 gol': ['U1.5', 'O1.5'],
  '3,5 gol': ['U3.5', 'O3.5'],
};
export const shortTitle = (k: MarketKey) => MARKET_LABELS[k].replace('.', ',');
export const folded = (s: string) =>
  s
    .toLowerCase()
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
export const title = (m: Match) => m.home.name + ' – ' + m.away.name;
export const clean = (m: Match) =>
  !!m.model && m.model.source !== 'piyasa' && ['high', 'medium'].includes(m.model.data_quality);
export const openMatch = (m: Match, now: number) =>
  m.status === 'scheduled' && !m.result && Date.parse(m.kickoff) > now;
export const freshLimit = 6 * 3600000;
export const stamp = (m: Match) => m.provenance?.odds?.t || '';
export function reason(m: Match, now: number) {
  if (!openMatch(m, now)) return 'Başladı veya bitti';
  if (!m.code || m.identity_conflict || m.score_conflict) return 'Eşleşme belirsiz';
  if (m.mbs !== 1) return 'Tekli oynanamaz';
  if (!clean(m)) return 'Bağımsız model yetersiz';
  for (const key of ['fixture', 'model']) {
    const item = m.provenance?.[key];
    if (item && !(Date.parse(item.t) <= now)) return 'Geçersiz veri zamanı';
  }
  const age = now - Date.parse(stamp(m));
  if (
    !m.odds ||
    !Number.isFinite(age) ||
    age < 0 ||
    age > freshLimit ||
    m.flags?.some((f) => f.includes('Önceki çalıştırmadan'))
  )
    return 'Oran eski veya eksik';
  return '';
}
export function unique(ms: Match[]) {
  const ids = new Set<string>(),
    codes = new Set<string>(),
    fixtures = new Set<string>();
  return ms.filter((m) => {
    const key = folded(title(m)) + '|' + m.kickoff;
    if (ids.has(m.id) || fixtures.has(key) || (m.code && codes.has(m.code))) return false;
    ids.add(m.id);
    fixtures.add(key);
    if (m.code) codes.add(m.code);
    return true;
  });
}
export function candidates(m: Match, now: number, rev15: boolean | '18' = false): Leg[] {
  if (reason(m, now)) return [];
  const legs: Leg[] = [];
  const extra = rev15 === '18' ? context18(m, now) : null;
  for (const [group, keys] of Object.entries(groups)) {
    const prices = keys.map((k) => m.odds?.[k] ?? 0);
    if (prices.some((x) => !Number.isFinite(x) || x <= 1)) continue;
    const sum = prices.reduce((a, x) => a + 1 / x, 0);
    if (sum < 0.99 || sum > 1.5) continue;
    const des =
      rev15 === true && m.model?.probs ? design(m, keys, Math.min(now, Date.parse(m.kickoff) - 1)) : null;
    const calibrated = des ? predict(des) : null;
    keys.forEach((market, i) => {
      const price = prices[i],
        model = m.model?.probs?.[market],
        fair = 1 / price / sum;
      if (!model || model < 0 || !Number.isFinite(model) || model >= 1 || Math.abs(model - fair) > 0.2)
        return;
      const base = (model + fair) / 2;
      const raw = extra?.p[market];
      const p = raw == null ? (calibrated?.[i] ?? base) : base * 0.75 + raw * 0.25;
      if (base < 0.3) return;
      const family = group.includes('gol') && group !== 'Karşılıklı gol' ? 'Toplam gol' : group;
      legs.push({
        id: m.id,
        code: m.code!,
        start: m.kickoff,
        fixture: title(m),
        market,
        label: shortTitle(market),
        family,
        price,
        league: m.league,
        grade: m.model?.data_quality,
        teams: [folded(m.home.name), folded(m.away.name)],
        margin: sum - 1,
        rev15: !!calibrated,
        archive18: raw,
        model,
        fair,
        p,
        at: stamp(m),
      });
    });
  }
  return legs;
}
// Eşik kontrolünde oranları kuruş hassasiyetinde tamsayı olarak çarp.
export const product = (a: number, b: number) => (Math.round(a * 100) * Math.round(b * 100)) / 10000;
export const priceText = (n: number) =>
  n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const cmp = (a: Slip, b: Slip) => b.p - a.p || a.price - b.price || a.id.localeCompare(b.id);
export function generate(
  day: DayFile,
  now: number,
  mode: Mode,
  min: number,
  rules = { max: 100, gap: 1, lead: 0, different: false, exclude: [] as string[], cut: 0 },
  rev15: boolean | 'agree' | '18' = false,
  config?: Config,
) {
  const matches = unique(day.matches);
  const skipped: Record<string, number> = {};
  const counts = new Map<string, number>();
  for (const m of day.matches) if (m.code) counts.set(m.code, (counts.get(m.code) || 0) + 1);
  const pool: Leg[][] = [];
  for (const m of matches) {
    if (rules.exclude.includes(m.id) || Date.parse(m.kickoff) - now < rules.lead * 60000) {
      skipped['Özel filtreler'] = (skipped['Özel filtreler'] || 0) + 1;
      continue;
    }
    const msg = m.code && counts.get(m.code)! > 1 ? 'Eşleşme belirsiz' : reason(m, now);
    if (timeTR(Date.parse(m.kickoff) || 0) !== day.date || msg) {
      const key = msg || 'Tarih uyuşmuyor';
      skipped[key] = (skipped[key] || 0) + 1;
      continue;
    }
    const ranked = (useNew: boolean | '18') =>
      candidates(m, now, useNew).filter(
        (l) =>
          Math.abs(l.fair - l.model) <= rules.gap &&
          l.p >= rules.cut &&
          (mode !== 'gol' || l.family !== 'Maç sonucu'),
      );
    const list = ranked(rev15 === '18' ? '18' : rev15 === true);
    if (rev15 === 'agree' && mode === 'tek') {
      const best = (legs: Leg[]) =>
        legs.filter((l) => l.price >= min && l.price <= rules.max).sort((a, b) => b.p - a.p)[0];
      const x = best(list),
        y = best(ranked(true));
      if (!y?.rev15 || x?.market !== y.market) {
        const k = 'Ortak seçim yok';
        skipped[k] = (skipped[k] || 0) + 1;
        continue;
      }
    }
    if (list.length) pool.push(list);
    else skipped['Geçerli pazar yok'] = (skipped['Geçerli pazar yok'] || 0) + 1;
  }
  function make(legs: Leg[], price: number): Slip {
    legs.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));
    return {
      id:
        (rev15 === '18' ? 'v18|' : rev15 === 'agree' ? 'ortak|' : rev15 ? 'v15|' : '') +
        day.date +
        '|' +
        legs.map((l) => l.id + '#' + l.market + '@' + l.price).join('|'),
      day: day.date,
      mode,
      legs,
      price,
      p: legs.reduce((t, l) => t * l.p, 1),
    };
  }
  if (config && mode !== 'tek') {
    const rows = combinations(pool, Math.max(3, min), rules.max, rules.different, now, config.size);
    return { slips: select(rows, config, make), skipped, eligible: pool.length, pairs: rows.length };
  }
  const pairs: Slip[] = [];
  if (mode === 'tek') {
    for (const list of pool) {
      const top = list.filter((l) => l.price >= min && l.price <= rules.max).sort((a, b) => b.p - a.p)[0];
      if (top) pairs.push(make([top], top.price));
    }
  } else {
    for (let i = 0; i < pool.length; i++)
      for (let j = i + 1; j < pool.length; j++) {
        if (
          rules.different &&
          matches.find((m) => m.id === pool[i][0].id)?.league ===
            matches.find((m) => m.id === pool[j][0].id)?.league
        )
          continue;
        let best: Slip | undefined;
        for (const a of pool[i])
          for (const b of pool[j]) {
            if (a.family === b.family || a.id === b.id || a.code === b.code) continue;
            const price = product(a.price, b.price);
            if (price > rules.max || price < min || (best && a.p * b.p <= best.p)) continue;
            best = make([a, b], price);
          }
        if (best) pairs.push(best);
      }
  }
  // Her yeni kuponun başka maçlardan oluşmasını sağla.
  const used = new Set<string>(),
    slips: Slip[] = [];
  for (const s of pairs.sort(cmp)) {
    if (s.legs.some((l) => used.has(l.code))) continue;
    slips.push(s);
    s.legs.forEach((l) => used.add(l.code));
    if (slips.length === 4) break;
  }
  return { slips, skipped, eligible: pool.length, pairs: pairs.length };
}
export type Result = 'Bekliyor' | 'Kazandı' | 'Kaybetti' | 'Kontrol gerekli';
export function settle(s: Stored, matches?: Match[]): Result {
  if (!matches) return 'Bekliyor';
  let pending = false,
    review = false;
  for (const l of s.legs) {
    const found = matches.filter((m) => m.id === l.id && m.code === l.code);
    const m = found[0];
    if (
      found.length !== 1 ||
      m.identity_conflict ||
      m.score_conflict ||
      m.kickoff !== l.start ||
      title(m) !== l.fixture ||
      s.saved >= Date.parse(l.start)
    ) {
      review = true;
      continue;
    }
    const ft = m.result?.ft;
    if (!['scheduled', 'live', 'finished'].includes(m.status) || (m.status === 'finished' && !ft)) {
      review = true;
      continue;
    }
    if (m.status !== 'finished' || !ft) {
      pending = true;
      continue;
    }
    if (ft.length !== 2 || !ft.every((v) => Number.isInteger(v) && v >= 0)) {
      review = true;
      continue;
    }
    if (!marketWins(l.market, ...ft)) return 'Kaybetti';
  }
  return review ? 'Kontrol gerekli' : pending ? 'Bekliyor' : 'Kazandı';
}
export function ledger(rows: { s: Stored; r: Result }[]) {
  const closed = rows.filter((x) => x.r === 'Kazandı' || x.r === 'Kaybetti');
  const hits = closed.filter((x) => x.r === 'Kazandı');
  const net = hits.reduce((t, x) => t + x.s.price, 0) - closed.length;
  return { n: closed.length, hits: hits.length, net, roi: closed.length ? net / closed.length : null };
}
