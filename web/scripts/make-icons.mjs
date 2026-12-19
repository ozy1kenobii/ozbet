import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
const dir = new URL('../public/', import.meta.url);
const src = fs.readFileSync(new URL('favicon.svg', dir), 'utf8');
fs.writeFileSync(new URL('icons/icon.svg', dir), src);
for (const [size, file] of [
  [180, 'apple-touch-icon'],
  [192, 'icon-192'],
  [512, 'icon-512'],
  [512, 'icon-maskable-512'],
]) {
  const raw = file.includes('maskable')
    ? src.replace('rx="25"', 'rx="0"').replace('translate(3,0)', 'translate(16,14) scale(.70)')
    : src;
  fs.writeFileSync(
    new URL('icons/' + file + '.png', dir),
    new Resvg(raw, { fitTo: { mode: 'width', value: size } }).render().asPng(),
  );
}
