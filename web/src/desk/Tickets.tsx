import { csv, download, points, report } from './metrics';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Info,
  SlidersHorizontal,
  Ticket,
  Trash2,
} from 'lucide-react';
import type { DayFile, Match } from '../lib/types';
import { fmtTime, fmtShortDate, pct } from '../lib/format';
import { generate, ledger, priceText, settle, type Mode, type Slip, type Stored } from './engine';

export interface Archive {
  saved: Stored[];
  toggle: (s: Slip) => void;
}
type Inputs = { data: DayFile; now: number; archive: Archive };
export const route = (day: string, id: string) => '/mac/' + day + '/' + encodeURIComponent(id);
const trMode = { karma: 'Karma', gol: 'Gol', tek: 'Tek maç' };
function CopyButton({ s }: { s: Slip }) {
  const [ok, set] = useState('');
  const copy = async () => {
    const txt = [
      'OZBET · ' + fmtShortDate(s.day),
      ...s.legs.map((l) => fmtTime(l.start) + ' ' + l.fixture + ' · ' + l.label + ' @ ' + priceText(l.price)),
      'Toplam ' + priceText(s.price) + ' · Model tahmini ' + pct(s.p, 1) + ' · Sanal kupon',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      set('Kopyalandı');
    } catch {
      window.prompt('Kupon metnini kopyala', txt);
      return;
    }
    setTimeout(() => set(''), 1800);
  };
  return (
    <button className="symbol" title={ok || 'Kuponu kopyala'} aria-label={ok || 'Kuponu kopyala'} onClick={copy}>
      {ok ? <Check /> : <Copy />}
    </button>
  );
}
function TicketCard({
  s,
  archive,
  position,
  mini = false,
  history,
}: {
  s: Slip;
  archive: Archive;
  position: number;
  mini?: boolean;
  history?: { ms?: Match[]; saved: number; status: string };
}) {
  const marked = archive.saved.some((x) => x.id === s.id),
    edge = s.p - 1 / s.price;
  const weak = s.legs.reduce((a, b) => (a.p <= b.p ? a : b));
  return (
    <article className={'paper' + (mini ? ' mini' : '')} aria-label={'Kupon ' + position}>
      <div className="spaced ticketTitle">
        <span className="inlineFlex">
          <Ticket size={19} />
          {trMode[s.mode]} {s.mode !== 'tek' ? 'kupon' : ''} · {String(position).padStart(2, '0')}
        </span>
        {history ? (
          <span className={'tag ' + (history.status === 'Kazandı' ? 'pos' : '')}>{history.status}</span>
        ) : (
          <span className="tag">{s.legs.length} maç</span>
        )}
      </div>
      <div className="legs">
        {s.legs.map((l) => {
          const m = history?.ms?.find((r) => r.id === l.id && r.code === l.code);
          return (
            <Link className="leg" key={l.id} to={route(s.day, l.id)}>
              <div className="inlineFlex meta">
                <time>{fmtTime(l.start)}</time>
                <span>{l.fixture}</span>
                {m?.result && !m.score_conflict && !m.identity_conflict && <b>{m.result.ft.join('–')}</b>}
              </div>
              <div className="spaced">
                <strong>{l.label}</strong>
                <b>{priceText(l.price)}</b>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="tear" />
      <div className="spaced summary">
        <div>
          <small>Toplam oran</small>
          <strong>{priceText(s.price)}</strong>
        </div>
        <div>
          <small>Tahmin</small>
          <strong>{pct(s.p, 1)}</strong>
        </div>
        <div>
          <small>Başa baş</small>
          <strong>{pct(1 / s.price, 1)}</strong>
        </div>
      </div>
      <div className={'signal ' + (edge >= 0 ? 'neutral' : '')}>
        <Info size={15} />
        {edge < 0 ? 'Tahmin başa baş eşiğinin altında.' : 'Tahmin eşiği karşılıyor. Sonuç belirsiz.'}
      </div>
      {mini ? (
        <Link className="primary full" to={'/hazir/' + s.day}>
          Hazır kuponlara git <ArrowRight size={17} />
        </Link>
      ) : (
        <>
          <details className="explain">
            <summary>
              Neden bu seçimler? <ChevronDown size={16} />
            </summary>
            {s.legs.map((l) => (
              <div key={l.id}>
                <b>
                  {l.fixture} · {l.label}
                </b>
                <p>
                  Model {pct(l.model, 1)} · Marjsız piyasa {pct(l.fair, 1)}
                </p>
                <p>
                  İkisinin ortalaması {pct(l.p, 1)} · Oran saati {fmtShortDate(l.at)} {fmtTime(l.at)}
                </p>
              </div>
            ))}
            {s.legs.length > 1 && (
              <p>
                Daha düşük olasılıklı seçim{' '}
                <b>
                  {weak.fixture} · {weak.label}
                </b>
              </p>
            )}
            <p>Beklenen birim getiri {pct(s.p * s.price - 1, 1)}. Hesap, model tahminine bağlıdır.</p>
          </details>
          <div className="actions">
            {history ? (
              <>
                <small>Kaydedildi · {fmtTime(new Date(history.saved).toISOString())}</small>
                <button className="symbol ml-auto" aria-label="Kaydı kaldır" onClick={() => archive.toggle(s)}>
                  <Trash2 />
                </button>
              </>
            ) : (
              <button className="secondary grow" onClick={() => archive.toggle(s)} aria-pressed={marked}>
                {marked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                {marked ? 'Kaydedildi' : 'Sanal takibe al'}
              </button>
            )}
            <CopyButton s={s} />
          </div>
        </>
      )}
    </article>
  );
}
function Nothing({ message }: { message: string }) {
  return (
    <div className="blank">
      <Ticket size={27} />
      <h3>Uygun kupon yok</h3>
      <p>{message}</p>
    </div>
  );
}
export function Spotlight({ data, now, archive }: Inputs) {
  const [index, set] = useState(0);
  const a = useMemo(() => generate(data, now, 'karma', 4), [data, now]);
  const n = a.slips.length,
    i = index % n || 0;
  return (
    <section className="peek">
      <div className="spaced">
        <h2>Hazır kuponlar</h2>
        {n > 1 && (
          <div className="pager">
            <button aria-label="Önceki kupon" onClick={() => set((i + n - 1) % n)}>
              <ChevronLeft />
            </button>
            <small>
              {i + 1} / {n}
            </small>
            <button aria-label="Sonraki kupon" onClick={() => set((i + 1) % n)}>
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      {n ? (
        <TicketCard key={a.slips[i].id} s={a.slips[i]} position={i + 1} archive={archive} mini />
      ) : (
        <div className="sheet">
          <Nothing message="Bu bültende 4,00 oran sınırını geçen güncel karma kupon bulunamadı." />
          <Link to={'/hazir/' + data.date} className="primary full">
            Diğer seçenekler <ArrowRight size={16} />
          </Link>
        </div>
      )}
    </section>
  );
}
export function Tickets({ data, now, archive }: Inputs) {
  const [type, set] = useState<Mode>('karma'),
    [floor, choose] = useState(4);
  const defaults = { max: 100, gap: 1, lead: 0, different: false, cut: 0 };
  const [opts, tune] = useState(defaults),
    [skip, avoid] = useState(false),
    [sort, order] = useState('Olasılık');
  const a = useMemo(
    () =>
      generate(data, now, type, floor, {
        ...opts,
        exclude: skip ? archive.saved.flatMap((s) => s.legs.map((l) => l.id)) : [],
      }),
    [data, now, type, floor, opts, skip, archive.saved],
  );
  const sorted = [...a.slips].sort((x, y) =>
    sort === 'İlk maç'
      ? Date.parse(x.legs[0].start) - Date.parse(y.legs[0].start)
      : sort === 'Oran'
        ? y.price - x.price
        : sort === 'Eşik farkı'
          ? y.p - 1 / y.price - (x.p - 1 / x.price)
          : y.p - x.p,
  );
  const repeats = new Set(archive.saved.flatMap((s) => s.legs.map((l) => l.id)));
  const custom = skip || JSON.stringify(opts) !== JSON.stringify(defaults);

  return (
    <>
      <section className="bar sheet spaced">
        <div className="tabs">
          {(['karma', 'gol', 'tek'] as Mode[]).map((k) => (
            <button
              key={k}
              aria-pressed={k === type}
              onClick={() => {
                set(k);
                choose(k === 'tek' ? 1 : 4);
              }}
            >
              {trMode[k]}
            </button>
          ))}
        </div>
        <label className="inlineFlex meta">
          <SlidersHorizontal size={16} />
          En az oran
          <select value={floor} onChange={(e) => choose(+e.target.value)}>
            {(type === 'tek' ? [1, 1.3, 1.5, 1.75, 2, 2.5] : [1, 1.5, 2, 2.5, 3, 4, 5, 6]).map((t) => (
              <option key={t} value={t}>
                {t === 1 ? 'Sınır yok' : priceText(t)}
              </option>
            ))}
          </select>
        </label>
      </section>
      <details className="sheet tune">
        <summary>Kupon kuralları {custom ? ' · Filtre etkin' : ''}</summary>
        <div className="studioBar">
          {(
            [
              ['max', 'En yüksek oran', [100, 2, 3, 4, 5, 6, 8, 10]],
              ['lead', 'Başlangıca en az', [0, 15, 30, 60, 120]],
              ['gap', 'En fazla model farkı', [1, 0.05, 0.1, 0.15]],
              ['cut', 'Seçim olasılığı alt sınırı', [0, 0.4, 0.5, 0.6]],
            ] as const
          ).map(([k, text, values]) => (
            <label key={k}>
              {text}
              <select value={opts[k]} onChange={(e) => tune({ ...opts, [k]: +e.target.value })}>
                {values.map((v, i) => (
                  <option key={v} value={v}>
                    {!i
                      ? 'Varsayılan'
                      : k === 'lead'
                        ? v + ' dakika'
                        : k === 'max'
                          ? priceText(v)
                          : k === 'gap'
                            ? Math.round(v * 100) + ' puan'
                            : pct(v)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Sıralama
            <select value={sort} onChange={(e) => order(e.target.value)}>
              {['Olasılık', 'İlk maç', 'Oran', 'Eşik farkı'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={skip} onChange={() => avoid(!skip)} /> Kayıtlı maçları çıkar
          </label>
          {type !== 'tek' && (
            <label>
              <input
                type="checkbox"
                checked={opts.different}
                onChange={() => tune({ ...opts, different: !opts.different })}
              />{' '}
              Farklı ligler
            </label>
          )}
          <button
            className="inklink"
            onClick={() => {
              tune(defaults);
              avoid(false);
              order('Olasılık');
              choose(type === 'tek' ? 1 : 4);
            }}
          >
            Kuralları sıfırla
          </button>
        </div>
        {opts.max < floor && <p role="alert">Üst sınır en az {priceText(floor)} olmalı.</p>}
      </details>
      {sorted.some((s) => s.legs.some((l) => repeats.has(l.id))) && (
        <p className="signal">Listede kayıtlı kuponlarınla ortak maç var. Kupon kurallarından çıkarabilirsin.</p>
      )}
      <div className="spaced hint">
        <span>
          {a.eligible} uygun maç · {a.slips.length} sanal kupon
        </span>
        <Link to={'/takip/' + data.date}>
          Kayıtlarım <ArrowRight size={15} />
        </Link>
      </div>
      <div className="tickets">
        {sorted.map((s, i) => (
          <TicketCard archive={archive} key={s.id} s={s} position={i + 1} />
        ))}
      </div>
      {!a.slips.length && (
        <div className="sheet">
          <Nothing
            message={
              a.eligible
                ? 'Seçtiğin oran sınırı ve kupon türü için yeterli farklı maç yok.'
                : 'Güncel oranı ve yeterli takım verisi olan, başlamamış MBS 1 maçı yok.'
            }
          />
        </div>
      )}
      <details className="sheet why" open={!a.slips.length}>
        <summary>
          Kuponlar nasıl hazırlanıyor? <ChevronDown size={17} />
        </summary>
        <p>
          Seçimler bültendeki maç başına MBS 1 kaydıyla sınırlı. Her pazarın tekli oynanabildiği ayrıca
          doğrulanmadı. Oranlar son veri paketinden alınır ve değişebilir.
        </p>
        <p>
          Takım modeline ve marjı temizlenmiş piyasa olasılığına eşit ağırlık verilir. Aradaki fark 20 puanı
          aşarsa veya ortalama %30’un altındaysa seçim elenir. Bu eşikler deneysel.
        </p>
        <p>
          Karma kupon iki ayrı maç ve farklı tahmin türleri içerir. Gol sekmesinde toplam gol ile karşılıklı gol
          eşleşir. Maçlar bağımsız kabul edilir. Tahminler çarpılır ve yüksekten düşüğe sıralanır. Bir maç aynı
          listede yalnız bir kez kullanılır. En fazla dört kupon gösterilir.
        </p>
        <p>
          Başa baş eşiği 1 ÷ toplam oran. Modelin geçmişte bu eşiği aştığı doğrulanmadı. Oran kaydı altı saati
          geçtiğinde o maç listeden çıkar.
        </p>
        <div className="reasons">
          {Object.entries(a.skipped).map(([k, n]) => (
            <span key={k}>
              {k} · {n}
            </span>
          ))}
        </div>
      </details>
    </>
  );
}
export function History({ archive, data }: { archive: Archive; data: DayFile }) {
  const rows = archive.saved.filter((s) => s.day === data.date).map((s) => ({ s, r: settle(s, data.matches) }));
  const [status, chooseStatus] = useState('Tümü'),
    [kind, chooseKind] = useState('Tümü');
  const filtered = rows.filter(
    (x) => (status === 'Tümü' || x.r === status) && (kind === 'Tümü' || trMode[x.s.mode] === kind),
  );
  const total = ledger(filtered),
    perf = report(filtered);
  const exportRows = () =>
    download(
      'takip-' + data.date + '.csv',
      csv([
        ['Tarih', 'Tür', 'Seçimler', 'Toplam oran', 'Tahmin', 'Durum'],
        ...filtered.map(({ s, r }) => [
          s.day,
          trMode[s.mode],
          s.legs.map((l) => l.fixture + ' ' + l.label).join(' / '),
          priceText(s.price),
          pct(s.p, 1),
          r,
        ]),
      ]),
    );

  return (
    <section>
      <div className="spaced">
        <h2>Kaydettiğim kuponlar</h2>
        <Link className="inklink" to={'/hazir/' + data.date}>
          Hazır kuponlar <ArrowRight size={15} />
        </Link>
      </div>
      {!rows.length ? (
        <div className="sheet blank">
          <Bookmark size={26} />
          <h3>Bu tarihte kayıt yok</h3>
          <p>Hazır kuponları kaydettiğinde oranları ve tahminleri burada sabit kalır.</p>
        </div>
      ) : (
        <>
          <div className="studioBar sheet">
            <label>
              Durum
              <select value={status} onChange={(e) => chooseStatus(e.target.value)}>
                {['Tümü', 'Kazandı', 'Kaybetti', 'Kontrol gerekli', 'Bekliyor'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Kupon türü
              <select value={kind} onChange={(e) => chooseKind(e.target.value)}>
                {['Tümü', ...Object.values(trMode)].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <button className="secondary" disabled={!filtered.length} onClick={exportRows}>
              Kayıtları indir
            </button>
          </div>
          {!filtered.length && <p className="hint">Bu filtreyle eşleşen kayıt yok.</p>}
          <div className="sheet stats">
            <div>
              <small>Kayıt</small>
              <b>{filtered.length}</b>
            </div>
            <div>
              <small>Kazanan / biten</small>
              <b>
                {total.hits} / {total.n}
              </b>
            </div>
            <div>
              <small>Net birim</small>
              <b>{total.n ? total.net.toLocaleString('tr-TR', { maximumFractionDigits: 4 }) : '–'}</b>
            </div>
            <div>
              <small>Getiri</small>
              <b>{pct(total.roi, 1)}</b>
            </div>
          </div>
          <details className="sheet tune">
            <summary>Günlük performans · {total.n} sonuç</summary>
            {total.n ? (
              <>
                <p className="hint">Kayıt sırasına göre sanal bakiye · başlangıç 0 birim</p>
                <svg
                  viewBox="0 0 300 66"
                  preserveAspectRatio="none"
                  className="trend14"
                  aria-label="Bakiye grafiği"
                >
                  <polyline points={points(perf.curve)} fill="none" stroke="var(--green)" strokeWidth="2" />
                </svg>
                <div className="strip">
                  <div>
                    İsabet<strong>{pct(total.hits / total.n, 1)}</strong>
                  </div>
                  <div>
                    En uzun kayıp serisi<strong>{perf.maxLoss}</strong>
                  </div>
                  <div>
                    Zirveden düşüş<strong>{priceText(perf.dd)}</strong>
                  </div>
                  <div>
                    Brier skoru<strong>{perf.brier?.toFixed(3)}</strong>
                  </div>
                </div>
                <p className="meta">
                  Brier skoru tahmin hatasının karesinin ortalamasıdır. Sıfıra yaklaştıkça hata azalır. Az sayıda
                  sonuçla uzun vadeli başarı ölçülemez.
                </p>
              </>
            ) : (
              <p className="hint">İlk sonuç doğrulandığında hesaplanacak.</p>
            )}
          </details>
          <div className="tickets">
            {filtered.map(({ s, r }, i) => (
              <TicketCard
                key={s.id}
                position={i + 1}
                s={s}
                archive={archive}
                history={{ ms: data.matches, saved: s.saved, status: r }}
              />
            ))}
          </div>
        </>
      )}
      <p className="hint">
        Her kupon 1 sanal birim. Sonuçlar bülten güncellendiğinde işlenir. Bekleyenler ve doğrulanamayanlar
        getiriye katılmaz. Kayıtlar bu tarayıcıda tutulur.
      </p>
    </section>
  );
}
