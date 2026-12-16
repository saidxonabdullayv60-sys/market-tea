// NAFIS saytini qayta yig‘ish:  npm install  →  node build.mjs   (natija: dist/ papkasi)
// src/ dagi kodni (three.js bilan birga) bitta js/app.js ga yig‘adi, models/ dagi .glb fayllarni
// base64 .js ko‘rinishiga o‘giradi (shunda sayt serversiz, index.html ni ikki marta bosib ochilganda ham ishlaydi).
import * as esbuild from 'esbuild';
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url';
const root = path.dirname(fileURLToPath(import.meta.url)), dist = path.join(root, 'dist');
const P = (...a) => path.join(root, ...a);
fs.rmSync(dist, {recursive: true, force: true});
for (const d of ['js/models', 'css', 'fonts', 'img']) fs.mkdirSync(path.join(dist, d), {recursive: true});

await esbuild.build({entryPoints: [P('src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: path.join(dist, 'js/app.js'), legalComments: 'none'});

for (const f of fs.readdirSync(P('models')).filter(f => f.endsWith('.glb'))) {       // models/table.glb → js/models/table.js
  const id = f.replace(/\.glb$/, '');
  fs.writeFileSync(path.join(dist, `js/models/${id}.js`), `(window.__M=window.__M||{})[${JSON.stringify(id)}]="${fs.readFileSync(P('models', f)).toString('base64')}";`);
}
fs.copyFileSync(P('src/index.html'), path.join(dist, 'index.html'));
fs.copyFileSync(P('src/style.css'), path.join(dist, 'css/style.css'));
for (const f of fs.readdirSync(P('src/img'))) fs.copyFileSync(P('src/img', f), path.join(dist, 'img', f));

const fp = P('node_modules/@fontsource');
const fonts = {
  'cormorant-garamond-300.woff2': 'cormorant-garamond/files/cormorant-garamond-latin-300-normal.woff2',
  'cormorant-garamond-300i.woff2': 'cormorant-garamond/files/cormorant-garamond-latin-300-italic.woff2',
  'cormorant-garamond-400.woff2': 'cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2',
  'cormorant-garamond-500.woff2': 'cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2',
  'cormorant-garamond-500i.woff2': 'cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2',
  'cormorant-garamond-600.woff2': 'cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2',
  'inter-400.woff2': 'inter/files/inter-latin-400-normal.woff2',
  'inter-500.woff2': 'inter/files/inter-latin-500-normal.woff2',
  'inter-600.woff2': 'inter/files/inter-latin-600-normal.woff2',
};
for (const [to, from] of Object.entries(fonts)) fs.copyFileSync(path.join(fp, from), path.join(dist, 'fonts', to));
console.log('Tayyor →', dist, '(' + (fs.statSync(path.join(dist, 'js/app.js')).size / 1024).toFixed(0) + ' KB app.js)');
