import type { Leg, Slip } from './engine';
type Row = {
  legs: Leg[];
  price: number;
  p: number;
  ev: number;
  low: number;
  high: number;
  spread: number;
  gap: number;
  bias: number;
  margin: number;
  leagues: number;
  times: number;
  families: number;
  span: number;
  age: number;
  sd: number;
  robust: number;
  model: number;
  fair: number;
  score: number;
};
type Test = [string, (s: Row) => boolean, ((s: Row) => number)?];
const any = () => true;
const balance = (s: Row) => Math.log(s.p) + 0.35 * Math.log(1 + s.ev) - 0.6 * s.gap;
const has = (s: Row, key: string) => s.legs.some((x) => x.market.startsWith(key));
const family = (s: Row, key: string) => s.legs.some((x) => x.family === key);
export const trials: Test[] = [
  ['Dengeli', any],
  ['En yüksek olasılık', any, (s) => s.p],
  ['Beklenen getiri', any, (s) => s.ev],
  ['Zayıf halka', any, (s) => s.low],
  ['Piyasa sırası', any, (s) => s.fair],
  ['Takım sırası', any, (s) => s.model],
  ['Kötümser olasılık', any, (s) => s.robust],
  ['Kötümser getiri', any, (s) => s.robust * s.price],
  ['Piyasa ve takım uzlaşısı', any, (s) => Math.min(s.model, s.fair)],
  ['En düşük marj', any, (s) => -s.margin],
  ['Düşük görüş farkı', any, (s) => -s.gap],
  ['Pozitif takım sapması', any, (s) => s.bias],
  ['Düşük oynaklık', any, (s) => -s.sd],
  ['Oran dengesini koru', any, (s) => -s.spread],
  ['Taze oran önceliği', any, (s) => -s.age],
  ['Kısa zaman aralığı', any, (s) => -s.span],
  ['Maçları zamana yay', any, (s) => s.span],
  ['Farklı lig önceliği', any, (s) => s.leagues],
  ['Pazar çeşitliliği', any, (s) => s.families],
  ['Farklı başlama saatleri', any, (s) => s.times],
  ['Yalnız üçlü', (s) => s.legs.length === 3],
  ['Yalnız dörtlü', (s) => s.legs.length === 4],
  ['Tüm ligler farklı', (s) => s.leagues === s.legs.length],
  ['Aynı lig tekrarı', (s) => s.leagues < s.legs.length],
  ['Üç pazar ailesi', (s) => s.families === 3],
  ['İki pazar ailesi', (s) => s.families === 2],
  ['Tüm saatler ayrı', (s) => s.times === s.legs.length],
  ['Tek saat', (s) => s.times === 1],
  ['İki saat içinde', (s) => s.span <= 120],
  ['Son bir saatin oranları', (s) => s.age <= 60],
  ['Maç sonucu içersin', (s) => family(s, 'Maç sonucu')],
  ['Yalnız gol', (s) => !family(s, 'Maç sonucu')],
  ['KG içersin', (s) => has(s, 'BTTS')],
  ['KG hariç', (s) => !has(s, 'BTTS')],
  ['Toplam gol hariç', (s) => !family(s, 'Toplam gol')],
  ['Üst içersin', (s) => has(s, 'O')],
  ['Alt içersin', (s) => has(s, 'U')],
  ['Alt ve üst birlikte', (s) => has(s, 'U') && has(s, 'O')],
  ['Ev sahibi galibiyeti', (s) => has(s, '1')],
  ['Deplasman galibiyeti', (s) => has(s, '2')],
  ['KG var', (s) => has(s, 'BTTS_Y')],
  ['KG yok', (s) => has(s, 'BTTS_N')],
  ['1,5 üst', (s) => has(s, 'O1.5')],
  ['2,5 üst', (s) => has(s, 'O2.5')],
  ['2,5 alt', (s) => has(s, 'U2.5')],
  ['3,5 alt', (s) => has(s, 'U3.5')],
  ['Düşük oranı ele', (s) => s.legs.every((l) => l.price >= 1.25)],
  ['Yüksek oranı ele', (s) => s.high <= 1.8],
  ['Her ayak en az %55', (s) => s.low >= 0.55],
  ['Oran farkı en çok 0,40', (s) => s.spread <= 0.4],
  ['Toplam 3–4', (s) => s.price < 4],
  ['Toplam 4–6', (s) => s.price >= 4 && s.price < 6],
  ['Toplam 6 ve üzeri', (s) => s.price >= 6],
  ['Her ayakta model önde', (s) => s.legs.every((l) => l.model > l.fair)],
  ['Ortalama marj en çok %15', (s) => s.margin <= 0.15],
  ['Görüş farkı en çok 8 puan', (s) => s.gap <= 0.08],
  ['Teorik başa baş üstü', (s) => s.ev > 0],
  ['Takım modeli başa baş üstü', (s) => s.model * s.price > 1],
  ['Bir ayakta pozitif beklenti', (s) => s.legs.some((l) => l.p * l.price > 1)],
  ['Her ayakta marj en çok %20', (s) => s.legs.every((l) => l.margin! <= 0.2)],
];
export type Config = { size: number; count: number; reuse: number; trial: number; guarded?: boolean };
export const standard: Config = { size: 0, count: 6, reuse: 2, trial: 0 };
export function combinations(
  pool: Leg[][],
  min: number,
  max: number,
  different: boolean,
  now: number,
  size: number,
) {
  const utility = (l: Leg) => l.p * Math.pow(l.p * l.price, 0.35);
  const shortlist = pool
    .map((g) => {
      const sorted = [...g].sort((a, b) => utility(b) - utility(a));
      const first = sorted.filter((l, i) => sorted.findIndex((x) => x.family === l.family) === i);
      return [...new Set([...first, ...sorted])].slice(0, 4);
    })
    .sort((a, b) => Math.max(...b.map(utility)) - Math.max(...a.map(utility)))
    .slice(0, 10);
  const rows: Row[] = [];
  const stack: Leg[] = [];
  function visit(i: number, raw: number, p: number) {
    const n = stack.length,
      price = raw / 100 ** n;
    if (price > max) return;
    if (n >= 3 && (!size || n === size) && price >= min) {
      const families = new Set(stack.map((l) => l.family)).size;
      if (families >= 2) {
        const prices = stack.map((l) => l.price),
          times = stack.map((l) => Date.parse(l.start));
        const high = Math.max(...prices),
          low = Math.min(...stack.map((l) => l.p));
        const r = {
          legs: [...stack],
          price,
          p,
          ev: p * price - 1,
          low,
          high,
          spread: high - Math.min(...prices),
          gap: Math.max(...stack.map((l) => Math.abs(l.model - l.fair))),
          bias: stack.reduce((v, l) => v + l.model - l.fair, 0) / n,
          margin: stack.reduce((v, l) => v + l.margin!, 0) / n,
          leagues: new Set(stack.map((l) => l.league)).size,
          times: new Set(times).size,
          families,
          span: (Math.max(...times) - Math.min(...times)) / 60000,
          age: Math.max(...stack.map((l) => (now - Date.parse(l.at)) / 60000)),
          sd: price * Math.sqrt(p * (1 - p)),
          robust: stack.reduce((v, l) => v * Math.min(l.model, l.fair), 1),
          model: stack.reduce((v, l) => v * l.model, 1),
          fair: stack.reduce((v, l) => v * l.fair, 1),
          score: 0,
        };
        r.score = balance(r);
        rows.push(r);
      }
    }
    if (n === (size || 4)) return;
    for (let j = i; j < shortlist.length; j++) {
      const group = shortlist[j];
      if (different && stack.some((l) => !l.league || !group[0].league || l.league === group[0].league))
        continue;
      for (const l of group) {
        stack.push(l);
        visit(j + 1, raw * Math.round(l.price * 100), p * l.p);
        stack.pop();
      }
    }
  }
  visit(0, 1, 1);
  return rows;
}
export function select(rows: Row[], config: Config, make: (legs: Leg[], price: number) => Slip) {
  const [, accept, rank = balance] = trials[config.trial];
  const slips: Slip[] = [],
    used = new Map<string, { market: string; n: number }>();
  const list = rows.filter(accept).sort((a, b) => rank(b) - rank(a) || b.score - a.score);
  for (const r of list) {
    if (config.guarded) {
      const teams = r.legs.flatMap((l) => l.teams || []);
      if (
        !teams.every(Boolean) ||
        new Set(teams).size !== 2 * r.legs.length ||
        r.leagues !== r.legs.length ||
        r.legs.some((l) => !l.league) ||
        r.gap > 0.15
      )
        continue;
    }
    if (
      r.legs.some((l) => {
        const u = used.get(l.id);
        return u && (u.n >= config.reuse || u.market !== l.market);
      })
    )
      continue;
    if (slips.some((s) => s.legs.filter((l) => r.legs.some((x) => x.id === l.id)).length > 1)) continue;
    slips.push(make([...r.legs], r.price));
    for (const l of r.legs) used.set(l.id, { market: l.market, n: (used.get(l.id)?.n || 0) + 1 });
    if (slips.length >= config.count) break;
  }
  return slips;
}
