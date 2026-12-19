import { lazy, Suspense, useEffect, useState } from 'react';
import { NavLink, Link, Route, Routes, useLocation } from 'react-router-dom';
import {
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  CircleUserRound,
  Ellipsis,
  Layers,
  Moon,
  NotebookText,
  PanelsTopLeft,
  ScanSearch,
  Star,
  Sun,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import { Loading } from './components/ui';
import { useTheme } from './lib/theme';
import { useOnline } from './lib/data';
import { useCoupon } from './lib/coupon';
import { timeTR } from './desk/engine';
import { useClock } from './lib/clock';

const Lab17 = lazy(() => import('./desk/Lab17'));
const Board = lazy(() => import('./desk/Board'));
const Pro = lazy(() => import('./pages/Pro'));
const Lab = lazy(() => import('./pages/Lab'));
const Classic = lazy(() => import('./pages/Home'));
const MatchDetail = lazy(() => import('./pages/MatchDetail'));
const Coupon = lazy(() => import('./pages/Coupon'));
const Scorecard = lazy(() => import('./pages/Scorecard'));
const Sources = lazy(() => import('./pages/Sources'));
const Rehber = lazy(() => import('./pages/Rehber'));
const BenzerOran = lazy(() => import('./pages/BenzerOran'));

const links = [
  { to: '/', name: 'Bülten', icon: PanelsTopLeft },
  { to: '/hazir', name: 'Hazır kuponlar', icon: Ticket },
  { to: '/takip', name: 'Takibim', icon: Star },
  { to: '/karne', name: 'Karne', icon: ChartNoAxesCombined },
];
export default function App() {
  const { isDark, toggle } = useTheme(),
    online = useOnline(),
    { items } = useCoupon();
  const { pathname } = useLocation();
  const [more, show] = useState(false);
  const today = timeTR(useClock());
  const date = pathname.match(/^\/(?:gun|masa|hazir|mac|pro|lab|takip)\/(\d{4}-\d{2}-\d{2})/)?.[1] || today;
  const desk = pathname === '/' || /^\/(gun|masa|hazir|takip|model17)(\/|$)/.test(pathname);
  useEffect(() => {
    show(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') show(false);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const menu = (
    <>
      {links.map(({ to, name, icon: Icon }) => (
        <NavLink
          key={to}
          to={to !== '/karne' && date !== today ? (to === '/' ? '/gun' : to) + '/' + date : to}
          end={to === '/'}
          className={({ isActive }) =>
            (isActive || (to === '/' && pathname.startsWith('/gun/')) ? 'selected ' : '') + 'navitem'
          }
        >
          <Icon />
          {name}
        </NavLink>
      ))}
      <button onClick={() => show(!more)} className="navitem more" aria-expanded={more}>
        <Ellipsis />
        Diğer
        <ChevronDown />
      </button>
    </>
  );
  return (
    <div className="site">
      <a
        href="#icerik"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('icerik')?.focus();
        }}
      >
        İçeriğe geç
      </a>
      <header className="head">
        <div className="frame mast">
          <Link to="/" aria-label="OZBET ana sayfa" className="wordmark">
            <img width="36" height="36" src="./favicon.svg" alt="" />
            OZ<span>BET</span>
          </Link>
          <nav className="bigmenu" aria-label="Ana menü">
            {menu}
          </nav>
          <div className="tools">
            <button
              className="symbol"
              onClick={toggle}
              aria-label={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
            >
              {isDark ? <Sun /> : <Moon />}
            </button>
            <Link to="/kupon" className="mybet">
              <NotebookText size={17} />
              Kuponum <b>{items.length}</b>
            </Link>
          </div>
        </div>
      </header>
      {more && (
        <>
          <button className="curtain" aria-label="Menüyü kapat" onClick={() => show(false)} />
          <div role="navigation" aria-label="Diğer araçlar" className="flyout" onClick={() => show(false)}>
            <div className="spaced">
              <strong>Diğer araçlar</strong>
              <button className="symbol" aria-label="Kapat">
                <X />
              </button>
            </div>
            <Link to={'/pro/' + date}>
              <Trophy />
              Maç laboratuvarı
            </Link>
            <Link to={'/lab/' + date}>
              <ChartNoAxesCombined />
              Simülasyonlar
            </Link>
            <Link to="/benzer-oran">
              <ScanSearch />
              Benzer oranlar
            </Link>
            <Link to="/kaynaklar">
              <Layers />
              Veri kaynakları
            </Link>
            <Link to="/rehber">
              <CircleHelp />
              Kullanım rehberi
            </Link>
            <Link to={'/klasik/' + date}>
              <CircleUserRound />
              Klasik bülten
            </Link>
          </div>
        </>
      )}
      {!online && (
        <div role="status" className="offline">
          Çevrimdışısın. Kayıtlı veriler güncel olmayabilir.
        </div>
      )}
      <main className={desk ? 'frame desk' : 'legacy frame'} tabIndex={-1} id="icerik">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/model17" element={<Lab17 />} />
            <Route path="/" element={<Board mode="home" />} />
            <Route path="/gun/:date" element={<Board mode="home" />} />
            <Route path="/masa/:date?" element={<Board mode="studio"/>}/>
            <Route path="/hazir/:date?" element={<Board mode="tickets" />} />
            <Route path="/takip/:date?" element={<Board mode="saved" />} />
            <Route path="/klasik/:date?" element={<Classic />} />
            <Route path="/mac/:date/:id" element={<MatchDetail />} />
            <Route path="/kupon" element={<Coupon />} />
            <Route path="/pro/:date/:id?" element={<Pro />} />
            <Route path="/lab/:date/:id?" element={<Lab />} />
            <Route path="/karne" element={<Scorecard />} />
            <Route path="/kaynaklar" element={<Sources />} />
            <Route path="/rehber" element={<Rehber />} />
            <Route path="/benzer-oran" element={<BenzerOran />} />
            <Route
              path="*"
              element={
                <Link className="btn btn-primary" to="/">
                  Sayfa bulunamadı · Bültene dön
                </Link>
              }
            />
          </Routes>
        </Suspense>
      </main>
      <footer className="frame bottom">
        <span>OZBET · 18+ &nbsp; Sanal takip ve istatistik. Tahminler kazanç garantisi vermez.</span>
        <Link to="/kaynaklar">Veri kaynakları</Link>
      </footer>
      <nav className="smallmenu" aria-label="Alt menü">
        {menu}
      </nav>
    </div>
  );
}
