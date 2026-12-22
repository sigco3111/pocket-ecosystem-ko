// Copies a Vite production build into the GitHub Pages docs folder.
// Build with VITE_SITE_URL set to the public address (without its trailing slash).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const raw = read('dist/index.html');
const jsTag = /<script type="module" crossorigin src="\.\/assets\/([^"/]+\.js)"><\/script>/;
const cssTag = /<link rel="stylesheet" crossorigin href="\.\/assets\/([^"/]+\.css)">/;
if (!jsTag.test(raw) || !cssTag.test(raw)) throw Error('Vite HTML does not contain the single bundled script and stylesheet');
const html = raw.replace(jsTag, (_, name) => '<script type="module">\n' + read(`dist/assets/${name}`).replace(/<\/script/gi, '<\\/script') + '\n</script>')
  .replace(cssTag, (_, name) => '<style>\n' + read(`dist/assets/${name}`).replaceAll('../pocket-ko.woff', './pocket-ko.woff') + '\n</style>');
mkdirSync('docs', { recursive: true });
writeFileSync('docs/.nojekyll', '');
writeFileSync('docs/index.html', html);
for (const name of ['pocket-ko.woff', 'OFL-Pocket-Hangul.txt', 'preview.png']) copyFileSync(`dist/${name}`, `docs/${name}`);
