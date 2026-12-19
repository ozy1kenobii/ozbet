// Son arşiv denemesini, uygulamanın kendi React görünümüyle taşınabilir biçimde derle.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const data = path.resolve(process.env.OZBET_DATA_DIR ?? '../data', 'lab');
const json = (file) => JSON.parse(fs.readFileSync(path.join(data, file + '.json'), 'utf8'));
const status = json('status');
const days = Object.keys(status.days).map(json);
if (!days.length) throw Error('Arşiv boş.');
const more = days.map((d) => json('../context/' + d.day));
const pro = days.map((d) => json('../pro/' + d.day)),
  report = json('../pro/status');
const src = `
import {Desk} from './src/pages/Pro';
import {Board} from './src/pages/Lab';
import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {fmtShortDate} from './src/lib/format';
const details=${JSON.stringify(more)},days=${JSON.stringify(days)},status=${JSON.stringify(status)};
const pro=${JSON.stringify(pro)},report=${JSON.stringify(report)};
function App(){
 const [old,change]=useState(false);
  const [n,pick]=useState(0);
  return <main className="mx-auto max-w-5xl px-4 py-5">
    <div className="mb-3 flex flex-wrap gap-2 items-center">
      {days.map((d,i)=><button key={d.day} className="chip" aria-pressed={i===n} onClick={()=>pick(i)}>{fmtShortDate(d.day)}</button>)}
    <button className="chip" onClick={()=>change(!old)}>{old?"REV12":"REV05"}</button></div>
    {old?<Board details={details[n]} key={n} day={days[n]} status={status}/>:<Desk status={report} key={n} day={pro[n]}/>}
    <p className="t-meta mt-4">Çevrimdışı arşiv · Veriler kendiliğinden yenilenmez. İstatistiksel denemedir. Kazanç garantisi yoktur.</p>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>);`;
const result = await build({
  stdin: { contents: src, resolveDir: process.cwd(), loader: 'tsx' },
  jsx: 'automatic',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  bundle: true,
  write: false,
  legalComments: 'inline',
});
const js = result.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script');
const folder = 'dist/assets';
const css = fs
  .readFileSync(
    path.join(
      folder,
      fs.readdirSync(folder).find((x) => x.endsWith('.css')),
    ),
    'utf8',
  )
  .replace(
    /url\(\.\/([\w.-]+\.woff2?)\)/g,
    (_, name) =>
      'url(data:font/' +
      name.split('.').pop() +
      ';base64,' +
      fs.readFileSync(path.join(folder, name)).toString('base64') +
      ')',
  );
const license = fs.readFileSync('node_modules/@fontsource/barlow/LICENSE', 'utf8');
fs.writeFileSync(
  process.argv[2] ?? 'ozbet-preview.html',
  `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>OZBET · MBS 1 laboratuvarı</title>
<style>${css}</style></head><body><div id="root"></div><script>${js}</script><!-- ${license} --></body></html>`,
);
