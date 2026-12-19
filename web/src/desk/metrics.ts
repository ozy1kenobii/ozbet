import type { Match } from '../lib/types';
import type { Stored, Result } from './engine';
export function download(name: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export const csv = (rows: string[][]) =>
  '\ufeff' +
  rows
    .map((r) => r.map((x) => '"' + x.replace(/^\s*[=+@-]/, "'$&").replace(/"/g, '""') + '"').join(';'))
    .join('\r\n');
export function calendar(m: Match, now: number) {
  const t = (x: number) => new Date(x).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const start = Date.parse(m.kickoff);
  const clean = (x: string) => x.replace(/[\r\n]/g, ' ').replace(/([\\;,])/g, '\\$1');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OZBET//TR',
    'BEGIN:VEVENT',
    'UID:' + clean(m.id) + '@ozbet',
    'DTSTAMP:' + t(now),
    'DTSTART:' + t(start),
    'DTEND:' + t(start + 7200000),
    'SUMMARY:' + clean(m.home.name + ' - ' + m.away.name),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT15M',
    'DESCRIPTION:Maç başlıyor',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
export function points(v: number[]) {
  const low = Math.min(...v),
    range = Math.max(...v) - low;
  return v
    .map((x, i) => [(i * 300) / Math.max(1, v.length - 1), range ? 60 - (54 * (x - low)) / range : 33].join(','))
    .join(' ');
}
export function report(rows: { s: Stored; r: Result }[]) {
  const curve = [0];
  let loss = 0,
    maxLoss = 0,
    peak = 0,
    dd = 0,
    bs = 0;
  for (const { s, r } of [...rows].sort((a, b) => a.s.saved - b.s.saved)) {
    if (r !== 'Kazandı' && r !== 'Kaybetti') continue;
    const win = r === 'Kazandı',
      v = curve[curve.length - 1] + (win ? s.price : 0) - 1;
    curve.push(v);
    loss = win ? 0 : loss + 1;
    maxLoss = Math.max(loss, maxLoss);
    peak = Math.max(peak, v);
    dd = Math.max(dd, peak - v);
    bs += (s.p - Number(win)) ** 2;
  }
  return { curve, maxLoss, dd, brier: curve.length > 1 ? bs / (curve.length - 1) : null };
}
