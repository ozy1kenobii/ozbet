// Pages derlemesinde günlük listeyi tam maç raporundan ayrı tut.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const source = resolve(process.env.OZBET_DATA_DIR || '../data');
const folder = resolve('dist/data/desk');
const take = (o, keys) => o && Object.fromEntries(keys.map((k) => [k, o[k]]));
if (existsSync(source)) {
  mkdirSync(folder, { recursive: true });
  for (const file of readdirSync(source).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n))) {
    const d = JSON.parse(readFileSync(resolve(source, file), 'utf8'));
    if (!Array.isArray(d.matches)) continue;
    const matches = d.matches.map((m) => ({
      ...take(m, [
        'id',
        'code',
        'mbs',
        'league',
        'league_name',
        'league_priority',
        'kickoff',
        'home',
        'away',
        'status',
        'result',
        'identity_conflict',
        'score_conflict',
        'flags',
      ]),
      odds_history: m.odds_history?.map((x) =>
        take(x, ['t', '1', 'X', '2', 'O1.5', 'U1.5', 'O2.5', 'U2.5', 'O3.5', 'U3.5', 'BTTS_Y', 'BTTS_N']),
      ),
      odds: take(m.odds, ['1', 'X', '2', 'O1.5', 'U1.5', 'O2.5', 'U2.5', 'O3.5', 'U3.5', 'BTTS_Y', 'BTTS_N']),
      stats:
        m.stats?.home && m.stats?.away
          ? { home: { form: m.stats.home.form || [] }, away: { form: m.stats.away.form || [] } }
          : null,
      model: take(m.model, [
        'probs',
        'sims',
        'source',
        'score_matrix',
        'data_quality',
        'lambda_home',
        'lambda_away',
      ]),
      market: take(m.market, ['implied']) && {
        implied: take(m.market.implied, Object.keys(m.model?.probs ?? {})),
      },
      provenance: take(m.provenance, ['odds']),
    }));
    writeFileSync(resolve(folder, file), JSON.stringify({ date: d.date, generated_at: d.generated_at, matches }));
  }
}
