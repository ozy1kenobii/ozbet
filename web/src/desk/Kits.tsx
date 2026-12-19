import { useId } from 'react';
import { folded } from './engine';

type Colors = [string, string, string?];
const colors: Record<string, Colors> = {
  barcelona: ['#13288c', '#c51c42', '#ffc968'],
  rsociedad: ['#1555da', '#ffffff', '#083492'],
  realsociedad: ['#1555da', '#ffffff', '#083492'],
  liverpool: ['#db142e', '#fff'],
  tottenham: ['#f8fafc', '#182c58'],
  asroma: ['#ab1534', '#ffb321'],
  roma: ['#ab1534', '#ffb321'],
  juventus: ['#10141d', '#ffffff', '#181c27'],
  realmadrid: ['#f7f8ff', '#cea554'],
  atleticomadrid: ['#db2436', '#fff', '#132c6d'],
  bdortmund: ['#ffda00', '#171818'],
  leipzig: ['#fff', '#c1152f'],
  galatasaray: ['#d8251c', '#ffb315', '#fb9d0c'],
  fenerbahce: ['#102a60', '#ffcf1e', '#fff'],
  besiktas: ['#141522', '#fff', '#fff'],
  trabzonspor: ['#7f1335', '#76cbdf', '#ffffff'],
  acmilan: ['#c51630', '#161619', '#fff'],
  inter: ['#123baa', '#111626', '#eee'],
  arsenal: ['#e11837', '#ffffff'],
  chelsea: ['#194ac4', '#fff'],
  manchestercity: ['#79c9ff', '#fff'],
  manchesterunited: ['#e10e2f', '#fff'],
  psg: ['#17295a', '#fb3956'],
  bayernmunih: ['#d21028', '#fff'],
  almeria: ['#cc2033', '#fff', '#be191d'],
  realvalladolid: ['#793eb2', '#fff', '#401182'],
  utrecht: ['#ed1b33', '#fff'],
  heerenveen: ['#1045a7', '#fff', '#da1127'],
  bochum: ['#255dde', '#fff'],
  magdeburg: ['#f0f5ff', '#1457ab'],
  fsittard: ['#ffdb17', '#027454'],
  srotterdam: ['#ee2e38', '#fff', '#18191c'],
};
const reserve: Colors[] = [
  ['#1b6ae2', '#fff'],
  ['#ed3f2e', '#ffe0a7'],
  ['#7231cb', '#fff'],
  ['#f9faff', '#192c55'],
  ['#ffbf21', '#171e26'],
  ['#23a892', '#fff', '#ececec'],
];
function palette(name: string, away: boolean) {
  const s = folded(name);
  return colors[s] ?? reserve[(Array.from(s).reduce((a, c) => a + c.charCodeAt(0), 0) % 3) + (away ? 3 : 0)];
}
const path =
  'M69 17 84 11Q100 20 116 11L131 17 161 26Q167 29 171 37L194 77 162 95 151 76 153 164Q119 175 47 164L49 76 38 95 6 77 29 37Q33 29 39 26Z';
export function Kit({ name, away = false, small = false }: { name: string; away?: boolean; small?: boolean }) {
  const i = 'k' + useId().replace(/:/g, '');
  const [base, second, trim] = palette(name, away);
  const link = (key: string) => 'url(#' + i + key + ')';
  const edge = trim ?? second;
  if (small)
    return (
      <svg viewBox="0 0 200 180" width="21" height="20" aria-hidden="true">
        <path d={path} fill={base} stroke="#718091" strokeWidth="5" />
        {trim && <path fill={second} d="M60 29h23v135H60zM112 29h23v135h-23z" />}
        <path d="M80 16Q100 52 120 16M13 67L42 84M187 67L158 84" fill="none" stroke={edge} strokeWidth="12" />
      </svg>
    );
  return (
    <svg className={away ? 'kit guest' : 'kit host'} viewBox="0 0 200 180" aria-hidden="true">
      <defs>
        <clipPath id={i + 'mask'}>
          <path d={path} />
        </clipPath>
        <linearGradient id={i + 'light'} x1="0" y1="0" x2=".95" y2=".35">
          <stop stopColor="white" stopOpacity=".35" />
          <stop offset=".19" stopOpacity=".28" />
          <stop offset=".27" stopColor="white" stopOpacity=".10" />
          <stop offset=".45" stopOpacity=".02" />
          <stop offset=".75" stopColor="white" stopOpacity=".09" />
          <stop offset=".88" stopOpacity=".23" />
          <stop offset="1" stopColor="white" stopOpacity=".17" />
        </linearGradient>
        <linearGradient id={i + 'shade'} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".4" />
          <stop offset=".18" stopColor="#fff" stopOpacity="0" />
          <stop offset=".52" stopOpacity="0" />
          <stop offset="1" stopOpacity=".21" />
        </linearGradient>
        <pattern id={i + 'texture'} width="3.5" height="3.5" patternUnits="userSpaceOnUse">
          <circle cx="1.75" cy="1.75" r=".68" opacity=".14" />
        </pattern>
      </defs>
      <g clipPath={link('mask')}>
        <rect width="200" height="180" fill={base} />
        {trim && [0, 1, 2].map((n) => <path key={n} fill={second} d={'M' + (50 + n * 40) + ' 13h20v160h-20z'} />)}
        <path d="M0 74 39 96 44 88 6 66ZM156 88 194 66 200 74 161 96Z" fill={edge} />
        <path
          d="M51 73Q51 39 36 28M149 73Q149 39 164 28M47 159Q100 167 153 159"
          stroke="#000"
          opacity=".19"
          strokeWidth="1.1"
          fill="none"
        />
        <path
          d="M34 32 71 19M37 36 76 22M166 32 129 19M163 36 124 22"
          stroke={edge}
          strokeWidth="2.1"
          fill="none"
        />
        <path
          d="M42 31Q60 65 48 145L65 97 51 116 66 69 53 87ZM155 46 127 104 147 83 137 135 154 161ZM90 152 139 136 148 144 118 143ZM50 127 92 151 59 140Z"
          opacity=".125"
        />
        <path d="M131 19Q112 52 72 21L72 3H131Z" fill="#101621" />
        <path d="M76 11Q99 46 124 11" stroke={edge} strokeWidth="6" fill="none" />
        <path d="M70 55 82 52 76 56 64 59Z" fill={edge} />
        <g transform="translate(118,48)">
          <path fill={edge} stroke="#fff" strokeWidth=".7" d="M0 1 7-1 14 1V8Q13 13 7 16 1 13 0 8Z" />
          <path d="M4 3h6l-6 7h6" fill="none" stroke={base} strokeWidth="2" />
        </g>
        <path d="M85 87h22l-10 10h14l-22 17 6-12H82l11-10H82Z" fill={edge} opacity=".88" />
        {['light', 'shade', 'texture'].map((k) => (
          <rect key={k} width="200" height="180" fill={link(k)} />
        ))}
      </g>
      <path d={path} fill="none" stroke="#fff" strokeOpacity=".32" />
    </svg>
  );
}
export function Artwork({ home, away }: { home: string; away: string }) {
  return (
    <div className="art" aria-hidden="true">
      <svg className="pitch" viewBox="0 0 420 260" preserveAspectRatio="xMidYMid slice" fill="none">
        <g transform="translate(224 134) rotate(-16)" stroke="#cefbb4">
          <g opacity=".35">
            <path
              d="M-249 -126H249V126H-249Z M0 -126V126 M-249 -86H-176V86H-249M249 -86H176V86H249"
              strokeWidth="2"
            />
            <circle r="58" strokeWidth="2" />
          </g>
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={'M' + (-240 + i * 60) + ' -275v550'} strokeWidth="30" opacity=".042" />
          ))}
        </g>
      </svg>
      <Kit name={away} away />
      <Kit name={home} />
    </div>
  );
}
