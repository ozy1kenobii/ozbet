import { Review18 } from './Review18';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import data from './results17.json';
import './lab17.css';
import { useJson } from '../lib/data';
import type { DayFile } from '../lib/types';
import { timeTR } from './engine';
import { history17 } from './record17';
const pct = (v: number) => '%' + (100 * v).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
const dec = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 4 });
const tabs = ['Karşılaştır', 'Dağılım', 'Kalibrasyon', 'Hatalar', 'İleri test', 'Sürümler'];
type Pick17 = {
  day: string;
  league: string;
  fixture: string;
  market: string;
  price: number;
  p: number;
  hit: number;
};
export default function Lab17() {
  const [tab, set] = useState(0),
    [q, search] = useState(''),
    [group, by] = useState('Oran'),
    [sort, order] = useState('validation');
  const current = useJson<DayFile>('desk/' + timeTR(Date.now()) + '.json');
  const m = data.models[1],
    base = data.models[0];
  const groups = new Map<string, Pick17[]>();
  for (const row of data.picks as Pick17[]) {
    const d = new Date(row.day);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const k =
      group === 'Gün'
        ? row.day
        : group === 'Ay'
          ? row.day.slice(0, 7)
          : group === 'Hafta'
            ? d.toISOString().slice(0, 10)
            : group === 'Lig'
              ? row.league
              : row.market;
    groups.set(k, [...(groups.get(k) || []), row]);
  }
  const rows =
    group === 'Oran'
      ? data.bands
      : [...groups].map(([name, a]) => ({
          name,
          n: a.length,
          hits: a.filter((x) => x.hit).length,
          rate: a.filter((x) => x.hit).length / a.length,
          roi: a.reduce((v, x) => v + x.price * Number(x.hit) - 1, 0) / a.length,
        }));
  const actual = history17();
  const done = actual.filter((x) => typeof x.hit === 'number');
  const models = data.models
    .filter((x) => x.name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')))
    .sort((a, b) =>
      sort === 'rate' ? b.rate - a.rate : sort === 'brier' ? a.brier - b.brier : a.validation - b.validation,
    );
  return (
    <div className="l17">
      <section className="intro17">
        <Link to="/">← Bülten</Link>
        <h1>Model laboratuvarı</h1>
        <p>8–18 Aralık 2026 · Arşiv testi · {data.models.length} model ve kural</p>
        <div className="k17">
          {[base, m].map((x, i) => (
            <div key={i}>
              <small>{i ? 'REV17 • Aday' : 'REV16 • Referans'}</small>
              <strong>{pct(x.rate)}</strong>
              {x.hits} / {x.n} doğru · Brier {dec(x.brier)}
            </div>
          ))}
        </div>
        <p>Aday • {m.name} · Aynı arşiv önceki deneylerde de kullanıldı. Canlı model değişmedi.</p>
      </section>
      <Review18 />
      <div className="switch17">
        {tabs.map((x, i) => (
          <button key={x} aria-pressed={tab === i} onClick={() => set(i)}>
            {x}
          </button>
        ))}
      </div>
      <section className="sheet box17">
        {tab === 0 && (
          <>
            <h2>Deney geçmişi</h2>
            <p>Seçim doğrulama döneminde yapıldı. Brier ve logaritmik kayıpta düşük değer daha iyi.</p>
            <input
              placeholder="Model ara"
              aria-label="Model ara"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select aria-label="Deney sırası" value={sort} onChange={(e) => order(e.target.value)}>
              <option value="validation">Doğrulama</option>
              <option value="rate">İsabet</option>
              <option value="brier">Brier</option>
            </select>
            {!models.length && <p>Eşleşme yok.</p>}
            {models.map((x, i) => (
              <details key={x.name + i}>
                <summary>
                  {x.name} · {pct(x.rate)}
                </summary>
                <p>
                  {x.hits}/{x.n} doğru · Brier {dec(x.brier)} · Log kaybı {dec(x.logloss)} · Sanal getiri{' '}
                  {pct(x.roi)} · Doğrulama {dec(x.validation)}
                </p>
              </details>
            ))}
          </>
        )}
        {tab === 1 && (
          <>
            <h2>Adayın isabeti</h2>
            <select value={group} aria-label="Kırılım" onChange={(e) => by(e.target.value)}>
              {['Oran', 'Lig', 'Pazar', 'Gün', 'Hafta', 'Ay'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            {rows.map((r) => (
              <div className="bar17" key={r.name}>
                <b>
                  {r.name} · {r.hits}/{r.n}
                </b>{' '}
                {r.n ? pct(r.rate) + ' · Getiri ' + pct(r.roi) : 'Veri yok'}
                <i style={{ width: pctCSS(r.rate) }} />
              </div>
            ))}
          </>
        )}
        {tab === 2 && (
          <>
            <h2>Olasılık ve gerçekleşme</h2>
            <p>
              Üst çubuk ortalama tahmini, alt çubuk gerçekleşen isabeti gösterir. Küçük gruplarda farklar
              oynak olabilir.
            </p>
            {data.calibration
              .filter((x) => x.n)
              .map((x) => (
                <div className="bar17" key={x.name}>
                  {x.name} · {x.n} maç · {pct(x.expected)} → {pct(x.actual)}
                  <i style={{ width: pctCSS(x.expected) }} />
                  <i style={{ width: pctCSS(x.actual), background: '#cc9233' }} />
                </div>
              ))}
          </>
        )}
        {tab === 3 && (
          <>
            <h2>Gerçekleşmeyen seçimler</h2>
            <p>
              Tahmin olasılığına göre sıralı. Kart, sakatlık veya taktik etkisi olay verisi olmadan
              belirlenemez.
            </p>
            {data.picks
              .filter((x) => !x.hit)
              .sort((a, b) => b.p - a.p)
              .map((x, i) => (
                <div key={i} className="bar17">
                  <b>{x.fixture}</b>
                  <br />
                  {x.day} · {x.market} · {pct(x.p)} · Oran {dec(x.price)}
                </div>
              ))}
          </>
        )}
        {tab === 4 && (
          <>
            <h2>Bu cihazdaki ilk tahminler</h2>
            <p>
              Çevrimdışı önizlemede kayıt kapalıdır. Yayındaki sitede açılan günlerde ilk uygun maç öncesi
              REV16 seçimi tarayıcıda saklanır. Maç bittikten sonra ilgili bülten tekrar açılınca sonuç
              kontrol edilir. Kayıtlar cihazlar arasında taşınmaz.
            </p>
            <b>
              {done.filter((x) => x.hit).length} / {done.length} doğru · {actual.length - done.length}{' '}
              bekliyor
            </b>
            {actual.map((x) => (
              <details key={x.id}>
                <summary>
                  {x.fixture} · {x.hit === 1 ? 'Doğru' : x.hit === 0 ? 'Yanlış' : 'Bekliyor'}
                </summary>
                <p>
                  {x.saved} · {x.market} · {pct(x.p)} · Veri {x.version} · {x.ft || 'Skor yok'} ·{' '}
                  {x.stats ? 'İstatistik var' : 'İstatistik eksik'}{' '}
                  {x.hit != null ? ' · Brier ' + dec((x.p - x.hit) ** 2) : ''}
                </p>
              </details>
            ))}
          </>
        )}
        {tab === 5 && (
          <>
            <h2>Veri ve sürüm geçmişi</h2>
            <p>
              {current.state === 'ready'
                ? current.data.date +
                  ' · ' +
                  current.data.matches.length +
                  ' maç · ' +
                  current.data.matches.filter((x) => x.odds).length +
                  ' oran kaydı'
                : 'Bugünkü bülten doğrulanamadı'}
            </p>
            <Link to="/kaynaklar">Kaynak durumunu aç →</Link>
            <p>REV14 · Model ve marjsız piyasa ortalaması</p>
            <p>REV15 · Deneysel yeniden sıralama</p>
            <p>REV16 · 60 kupon kuralı</p>
            <p>REV17 · Kronolojik model testi ve cihazda ileri takip</p>
          </>
        )}
      </section>
    </div>
  );
}
function pctCSS(x: number) {
  return Math.max(0, Math.min(100, x * 100)) + '%';
}
