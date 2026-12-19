import data from './open18.json';
import type { Match } from '../lib/types';
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[^\x00-\x7F]/g, '')
    .replace(/\b(fc|afc|sc|cf|as|ac|sk|jk|fk|ssc|ss|vfb|vfl|sv|calcio|club|tsg)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
const alias: Record<string, string> = {
  brighton: 'Brighton Hove Albion',
  coventry: 'Coventry City',
  mancity: 'Manchester City',
  manutd: 'Manchester United',
  newcastleutd: 'Newcastle United',
  nottinghamf: 'Nottingham Forest',
  bdortmund: 'Borussia Dortmund',
  bleverkusen: 'Bayer 04 Leverkusen',
  bayernmunih: 'Bayern München',
  efrankfurt: 'Eintracht Frankfurt',
  elversberg: '07 Elversberg',
  hamburg: 'Hamburger',
  hoffenheim: '1899 Hoffenheim',
  koln: '1 Köln',
  leipzig: 'RB Leipzig',
  mgladbach: 'Borussia Mönchengladbach',
  mainz: '1 FSV Mainz 05',
  paderborn: 'Paderborn 07',
  unionberlin: '1 Union Berlin',
  alaves: 'Deportivo Alavés',
  athbilbao: 'Athletic Club',
  atlmadrid: 'Atlético de Madrid',
  celtavigo: 'RC Celta de Vigo',
  espanyol: 'RCD Espanyol de Barcelona',
  levante: 'Levante UD',
  rsociedad: 'Real Sociedad de Fútbol',
  realbetis: 'Real Betis Balompié',
  vallecano: 'Rayo Vallecano de Madrid',
  atalanta: 'Atalanta BC',
  fiorentina: 'ACF Fiorentina',
  genoa: 'Genoa CFC',
  inter: 'Internazionale Milano',
  lecce: 'US Lecce',
  parma: 'Parma 1913',
  sassuolo: 'US Sassuolo',
  bologna: 'Bologna 1909',
  como: 'Como 1907',
  angers: 'Angers SCO',
  auxerre: 'AJ Auxerre',
  brest: 'Stade Brestois 29',
  lille: 'Lille OSC',
  lyon: 'Olympique Lyonnais',
  marsilya: 'Olympique de Marseille',
  nice: 'OGC Nice',
  psg: 'Paris Saint-Germain',
  rclens: 'Racing Club de Lens',
  rennes: 'Stade Rennais 1901',
  strasbourg: 'RC Strasbourg Alsace',
  troyes: 'ES Troyes',
  basaksehir: 'İstanbul Başakşehir',
  rizespor: 'Çaykur Rizespor',
  birmingham: 'Birmingham City',
  blackburnr: 'Blackburn Rovers',
  bolton: 'Bolton Wanderers',
  charlton: 'Charlton Athletic',
  preston: 'Preston North End',
  qpr: 'Queens Park Rangers',
  sheffieldutd: 'Sheffield United',
  westham: 'West Ham United',
  wolverhampton: 'Wolverhampton Wanderers',
  abielefeld: 'Arminia Bielefeld',
  braunschweig: 'Eintracht Braunschweig',
  ddresden: 'Dynamo Dresden',
  gfurth: 'SpVgg Greuther Fürth',
  kaiserslautern: '1 Kaiserslautern',
  karlsruhe: 'Karlsruher',
  magdeburg: '1 Magdeburg',
  nurnberg: '1 Nürnberg',
  azalkmaar: 'AZ',
  excelsior: 'SBV Excelsior',
  fsittard: 'Fortuna Sittard',
  feyenoord: 'Feyenoord Rotterdam',
  necnijmegen: 'NEC',
  willemii: 'Willem II Tilburg',
  zwolle: 'PEC Zwolle',
  benfica: 'Sport Lisboa e Benfica',
  braga: 'Sporting Clube de Braga',
  estrela: 'Estrela da Amadora',
  vguimaraes: 'Vitória Guimarães',
  anderlecht: 'RSC Anderlecht',
  antwerp: 'Royal Antwerp',
  charleroi: 'Sporting Charleroi',
  brugge: 'Club Brugge KV',
  mechelen: 'KV Mechelen',
  usgilloise: 'Union Saint-Gilloise',
  westerlo: 'KVC Westerlo',
};
type Team = (typeof data.teams)[keyof typeof data.teams];
const teams: Record<string, Team> = data.teams;
export function context18(m: Match, now: number) {
  const time = Date.parse(m.kickoff);
  if (!Number.isFinite(time) || Math.min(time, now) < Date.parse('2026-11-01T00:00:00+03:00')) return null;
  const lookup = (n: string) =>
    teams[m.league + '-' + norm(n)] || teams[m.league + '-' + norm(alias[norm(n)] || '')];
  const h = lookup(m.home.name),
    a = lookup(m.away.name);
  if (!h || !a || h === a || [h, a].some((x) => time - Date.parse(x.date) > 210 * 86400000)) return null;
  const u = (h.home[0] + a.away[1]) / 2,
    v = (h.home[1] + a.away[0]) / 2;
  const p: Record<string, number> = { '1': 0, '2': 0, X: 0, 'U1.5': 0, 'U2.5': 0, 'U3.5': 0, BTTS_Y: 0 };
  let total = 0;
  for (let i = 0, r = Math.exp(-u); i < 16; i++, r *= u / i) {
    for (let j = 0, s = Math.exp(-v); j < 16; j++, s *= v / j) {
      const mass = r * s;
      total += mass;
      p[i > j ? '1' : i < j ? '2' : 'X'] += mass;
      for (const k of [1.5, 2.5, 3.5]) if (i + j < k) p['U' + k] += mass;
      if (i * j) p.BTTS_Y += mass;
    }
  }
  for (const k in p) p[k] /= total;
  for (const k of [1.5, 2.5, 3.5]) p['O' + k] = 1 - p['U' + k];
  p.BTTS_N = 1 - p.BTTS_Y;
  return { h, a, p, u, v };
}
