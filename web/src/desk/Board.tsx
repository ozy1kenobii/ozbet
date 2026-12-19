import { record17 } from './record17';
import { Pulse } from './Insights17';
import { Studio } from './Studio';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RefreshCw,
  Star,
  Telescope,
  Timer,
  X,
} from 'lucide-react';
import { refreshCache, useJson, useIndex } from '../lib/data';
import { useClock } from '../lib/clock';
import { fmtDay, fmtTime, fmtDateTime, relDay } from '../lib/format';
import { readLS } from '../lib/storage';
import type { DayFile, Match } from '../lib/types';
import { clean, openMatch, timeTR, unique, type Stored } from './engine';
import { History, Spotlight, Tickets, type Archive } from './Tickets';
import { Artwork } from './Kits';
import { MatchList, Preview } from './Matches';

type Page = 'studio' | 'home' | 'tickets' | 'saved';
export interface BoardProps {
  data: DayFile;
  now: number;
  favorites: string[];
  star: (m: Match) => void;
  peek: (m: Match) => void;
}
function Hero({ matches, peek, now }: { matches: Match[]; peek: (m: Match) => void; now: number }) {
  const [idx, set] = useState(0);
  const [x, touch] = useState<number | null>(null);
  const pool = matches.filter(
    (m) => openMatch(m, now) && clean(m) && !m.identity_conflict && !m.score_conflict,
  );
  const slides = (pool.length ? pool : matches.filter((m) => openMatch(m, now))).slice(0, 4);
  const n = slides.length,
    i = idx % n || 0,
    m = slides[i];
  if (!m)
    return (
      <section className="hero ended">
        <div className="heroCopy">
          <div className="kicker">BÜLTEN ARŞİVİ</div>
          <h2>Günün maçları</h2>
          <p>Bu bültende başlamamış karşılaşma yok. Sonuçları aşağıdan inceleyebilirsin.</p>
        </div>
      </section>
    );
  return (
    <section
      className="hero"
      aria-label="Öne çıkan maçlar"
      onTouchStart={(e) => touch(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x !== null && Math.abs(e.changedTouches[0].clientX - x) > 55)
          set((i + n + (e.changedTouches[0].clientX < x ? 1 : -1)) % n);
        touch(null);
      }}
    >
      <Artwork key={m.id} home={m.home.name} away={m.away.name} />
      <div className="heroCopy">
        <div className="kicker">
          <span /> ÖNE ÇIKAN MAÇ
        </div>
        <h2 className={m.home.name.length > 16 || m.away.name.length > 16 ? 'long' : ''}>
          {m.home.name}
          <br />
          {m.away.name}
        </h2>
        <div className="heroMeta">
          <Clock3 size={15} />
          {fmtTime(m.kickoff)} <i /> {m.league_name}
        </div>
        <button className="lime" onClick={() => peek(m)}>
          Maç analizi <ArrowUpRight size={17} />
        </button>
      </div>
      {n > 1 && (
        <div className="dots">
          {slides.map((v, k) => (
            <button
              key={v.id}
              aria-pressed={i === k}
              aria-label={v.home.name + ' maçına geç'}
              onClick={() => set(k)}
            >
              <span />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
function stash<T>(key: string): T[] {
  const v = readLS<T[]>(key, []);
  return Array.isArray(v) ? v : [];
}
const FAV = 'ozbet-stars-v1',
  SAVE = 'ozbet-watch-v1';
export default function Board({ mode }: { mode: Page }) {
  const { date } = useParams(),
    nav = useNavigate(),
    now = useClock(),
    today = timeTR(now);
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today;
  const idx = useIndex(),
    file = useJson<DayFile>((import.meta.env.PROD ? 'desk/' : '') + day + '.json');
  const [selection, peek] = useState<Match | null>(null);
  const [favorites, setFav] = useState(() => stash<string>(FAV).filter((v) => typeof v === 'string'));
  const [saved, setSaved] = useState(() =>
    stash<Stored>(SAVE).filter(
      (s) =>
        s &&
        Array.isArray(s.legs) &&
        s.legs.length &&
        s.legs.every((l) => l && typeof l.fixture === 'string' && Number.isFinite(l.price)),
    ),
  );
  const [msg, say] = useState('');
  const [busy, spin] = useState(false);
  useEffect(() => {
    peek(null);
  }, [day, mode]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => say(''), 2900);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      if (!document.hidden && Date.now() - last >= 5 * 60000) {
        last = Date.now();
        refreshCache();
      }
    };
    const id = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  function store(key: string, value: unknown, text: string) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      say(text);
    } catch {
      say('Depolama kapalı. Değişiklik bu ekranda geçerli.');
    }
  }
  function star(m: Match) {
    const active = favorites.includes(m.id),
      list = active ? favorites.filter((v) => v !== m.id) : [m.id, ...favorites];
    setFav(list);
    store(FAV, list, active ? 'Takipten çıkarıldı' : 'Maç takibe alındı');
  }
  const archive: Archive = {
    saved,
    toggle(s) {
      const has = saved.some((v) => v.id === s.id);
      if (has && !confirm('Bu sanal kaydı takipten kaldırmak istiyor musun?')) return;
      const time = Date.now();
      if (!has && s.legs.some((l) => Date.parse(l.start) <= time || time - Date.parse(l.at) > 21600000)) {
        say('Maç başladı veya oran eskidi. Bülteni yenile.');
        return;
      }
      const list = has ? saved.filter((v) => v.id !== s.id) : [{ ...s, saved: time }, ...saved];
      setSaved(list);
      store(SAVE, list, has ? 'Kayıt kaldırıldı' : 'Tahmin ve oranlar Takibim’e kaydedildi');
    },
  };
  const dates = [
    ...new Set([day, today, ...(idx.state === 'ready' ? idx.data.dates : []), ...saved.map((v) => v.day)]),
  ]
    .sort()
    .reverse();
  const pos = dates.indexOf(day);
  const go = (d: string) =>
    nav(
      (mode === 'studio' ? '/masa/' : mode === 'home' ? '/gun/' : mode === 'saved' ? '/takip/' : '/hazir/') +
        d,
    );
  const data =
    file.state === 'ready' && file.data.date === day && Array.isArray(file.data.matches) ? file.data : null;
  const ms = useMemo(
    () =>
      unique(data?.matches ?? []).sort(
        (a, b) =>
          Number(clean(b)) - Number(clean(a)) ||
          a.league_priority - b.league_priority ||
          a.kickoff.localeCompare(b.kickoff),
      ),
    [data],
  );
  useEffect(() => {
    if (data) record17(data, now);
  }, [data, now]);
  const chosen = ms.find((m) => m.id === selection?.id);
  const props = data ? { data, now, favorites, star, peek } : null;
  const list = ms.filter((m) => favorites.includes(m.id));
  const refresh = () => {
    spin(true);
    refreshCache();
    setTimeout(() => spin(false), 800);
  };
  const name =
    mode === 'studio'
      ? 'Analiz masası'
      : mode === 'home'
        ? 'Günün bülteni'
        : mode === 'tickets'
          ? 'Hazır kuponlar'
          : 'Takibim';
  return (
    <>
      <div className="heading spaced">
        <div>
          <h1>{name}</h1>
          {data && (
            <div className="subline">
              <span className="statusDot" />
              {'Bülten ' + fmtDateTime(data.generated_at)} · TSİ
              {day !== today ? ' · ' + (day < today ? 'Arşiv' : 'Ön bülten') : ''}
            </div>
          )}
        </div>
        <div className="daytools">
          <div className="dateBox">
            <button aria-label="Önceki gün" disabled={!dates[pos + 1]} onClick={() => go(dates[pos + 1])}>
              <ChevronLeft />
            </button>
            <label>
              <CalendarDays />
              <span>{fmtDay(day)}</span>
              <select aria-label="Gün seç" value={day} onChange={(e) => go(e.target.value)}>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {relDay(d) ? relDay(d) + ' · ' : ''}
                    {fmtDay(d)} {d.slice(0, 4)}
                  </option>
                ))}
              </select>
            </label>
            <button aria-label="Sonraki gün" disabled={!dates[pos - 1]} onClick={() => go(dates[pos - 1])}>
              <ChevronRight />
            </button>
          </div>
          <button
            className={'symbol refresh' + (busy ? ' spin' : '')}
            onClick={refresh}
            title="Yayımlanmış son bülteni getir"
            aria-label="Bülteni yenile"
          >
            <RefreshCw />
          </button>
        </div>
      </div>
      {msg && (
        <div role="status" className="snack">
          {msg}
          <button onClick={() => say('')} aria-label="Bildirimi kapat">
            <X size={15} />
          </button>
        </div>
      )}
      {file.state === 'loading' ? (
        <div role="status" className="sheet blank">
          <Timer />
          Bülten yükleniyor…
        </div>
      ) : !data || !props ? (
        <div className="sheet blank">
          <CalendarDays />
          <h3>Bu güne ait bülten alınamadı</h3>
          <p>İnternet bağlantını kontrol et veya takvimden başka bir gün seç.</p>
          <button className="secondary" onClick={refresh}>
            Tekrar dene
          </button>
          {idx.state === 'ready' && idx.data.latest !== day && (
            <button className="inklink" onClick={() => go(idx.data.latest)}>
              Son bülteni aç
            </button>
          )}
        </div>
      ) : (
        <>
          {mode === 'studio' && <Studio {...props} matches={ms} key={day} />}
          {mode === 'home' && <Pulse ms={ms} now={now} />}
          {mode === 'home' && (
            <div className="gridMain">
              <div className="heroSpace">
                <Link className="desk14" to={'/masa/' + day}>
                  <Telescope size={18} />
                  Analiz masası <span>İki maçı karşılaştır</span>
                  <ChevronRight size={16} />
                </Link>
                <Hero key={day} matches={ms} peek={peek} now={now} />
              </div>
              <div className="under">
                <MatchList {...props} matches={ms} key={day} />
              </div>
              <aside className="rail">
                <Spotlight key={day} data={data} now={now} archive={archive} />
                <section className="sheet watch">
                  <div className="spaced">
                    <h3 className="inlineFlex">
                      <Star size={18} />
                      Takibim
                    </h3>
                    <Link className="inklink" to={'/takip/' + day}>
                      Tümü <ArrowRight size={15} />
                    </Link>
                  </div>
                  {list.length ? (
                    list.slice(0, 4).map((m) => (
                      <button className="watchrow" onClick={() => peek(m)} key={m.id}>
                        <b>{fmtTime(m.kickoff)}</b>
                        {m.home.name} – {m.away.name}
                      </button>
                    ))
                  ) : (
                    <p>Maçın yanındaki yıldıza dokun. Takip ettiğin maçları burada bulacaksın.</p>
                  )}
                </section>
                <Link className="sheet lablink" to={'/pro/' + day}>
                  <Telescope />
                  <div>
                    <b>Maç laboratuvarı</b>
                    <small>Model ve senaryo karşılaştırması</small>
                  </div>
                  <ChevronRight />
                </Link>
              </aside>
            </div>
          )}
          {mode === 'tickets' && <Tickets key={day} data={data} now={now} archive={archive} />}
          {mode === 'saved' && (
            <div className="tracking">
              <History data={data} archive={archive} />
              <MatchList {...props} matches={list} key={day} saved />
            </div>
          )}
          {chosen && <Preview {...props} match={chosen} close={() => peek(null)} />}
        </>
      )}
    </>
  );
}
