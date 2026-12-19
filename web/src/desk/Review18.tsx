import { useState } from 'react';
import data from './open18.json';
import audit from './compare18.json';
import { context18 } from './history18';
import type { Match } from '../lib/types';
const pc = (n: number) => '%' + (n * 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const num = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
export function Review18() {
  const [market, set] = useState('Tek');
  return (
    <section className="sheet box17">
      <h2>REV18 · Geçmiş maç testi</h2>
      <p>
        {num(data.count)} maç · {data.leagues} lig · {num(data.ht)} ilk yarı skoru
      </p>
      <label>
        Pazar seçimi{' '}
        <select aria-label="REV18 karşılaştırma" value={market} onChange={(e) => set(e.target.value)}>
          {['Tek', 'MS', 'KG', '1,5', '2,5', '3,5', 'Kupon'].map((x) => (
            <option key={x} value={x}>
              {x === 'Tek' ? 'Maç başına tek seçim' : x === 'Kupon' ? '3–4 maç • 3,00+' : x}
            </option>
          ))}
        </select>
      </label>
      {audit
        .filter((x) => x.label === market)
        .map((x) => (
          <div className="archiveBar18" key={x.ver}>
            <b>
              {x.ver === 'Piyasa'
                ? 'REV17 piyasa adayı'
                : x.ver === 'REV17'
                  ? 'REV17 varsayılan'
                  : 'REV18 deneysel'}{' '}
              · {x.h}/{x.n} · {pc(x.h / x.n)}
            </b>
            <i style={{ width: (100 * x.h) / x.n + '%' }} />
            Sanal net {num(x.net)} br. · Getiri {pc(x.roi)} · Brier {x.brier.toFixed(4)}
            {x.extra > 0 && (
              <p>
                Arşiv katkısı olan {x.extra} {market === 'Kupon' ? 'kupon' : 'maç'}
              </p>
            )}
          </div>
        ))}
      <p>
        8–18 Aralık 2026 · OZBET oranları · Her seçime bir sanal birim. Kârlılık doğrulanmadı. Eşleşmeyen
        maçlarda varsayılan tahmin korunur.
      </p>
      <details>
        <summary>Oransız test · {num(data.n)} maç</summary>
        <p>
          Temmuz 2024 ve sonrasında yalnız önceki günlerin skorlarıyla maç sonucu testi. Arşiv modeli{' '}
          {pc(data.values[0])}, ligin önceki sonuç dağılımı {pc(data.values[2])}. Üç sonuçlu Brier hatası
          sırasıyla {data.values[1].toFixed(4)} ve {data.values[3].toFixed(4)}. Bu ayrı testte getiri
          ölçülmedi.
        </p>
        <p>
          OpenFootball · {data.first} – {data.last} · Kapsam kesintili. Son 20 maçta eski gözlemler kademeli
          azaltılır. İç ve dış saha ortalamaları takım geneline doğru dengelenir. 210 günden eski takım
          geçmişi kullanılmaz.
        </p>
      </details>
    </section>
  );
}
export function Archive18({ m }: { m: Match }) {
  const r = context18(m, Date.now());
  if (!r) return <p>REV18 · Uygun arşiv eşleşmesi yok.</p>;
  return (
    <details className="sheet box17">
      <summary>REV18 · Takımların geçmişi</summary>
      <p>
        Bağımsız Poisson skor hesabı · Ev {num(r.u)} gol, konuk {num(r.v)} gol. Şut bazlı xG verisi
        kullanılmadı.
      </p>
      {[r.h, r.a].map((x, i) => (
        <div key={i} className="archiveBar18">
          <b>
            {i ? m.away.name : m.home.name} · {x.n} maç
          </b>
          <p>
            Son kayıt {x.date} · Son 5 maç {x.pts}/15 puan · Gol yemeden {pc(x.cs)}
          </p>
          <p>
            İlk yarıda gol çıkan maçlar{' '}
            {x.first == null ? 'yetersiz veri' : pc(x.first) + ' (' + x.hn + ' kayıt)'}
          </p>
        </div>
      ))}
      <p>
        Arşiv hesabı · MS 1 {pc(r.p['1'])} · X {pc(r.p.X)} · MS 2 {pc(r.p['2'])}
      </p>
    </details>
  );
}
