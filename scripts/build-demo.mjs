import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';

const directory = 'public/assets/';
const mimes = { '.woff': 'font/woff', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const assets = {};
for (const file of await readdir(directory)) {
  const mime = mimes[extname(file)];
  if (mime) assets['/assets/' + file] = 'data:' + mime + ';base64,' + (await readFile(directory + file)).toString('base64');
}
const inline = (text) => text.replace(/\/assets\/[a-z0-9.-]+\.(woff|svg)/g, (path) => assets[path]);
const bundle = [
  'public/seed.js', 'public/rules.js', 'lib/content.js', 'scripts/demo-adapter.js',
  'public/owner.js', 'public/app.js'
];
const bits = await Promise.all(bundle.map((file) => readFile(file, 'utf8')));
const js = bits.map((source) => source.replace(/^import .*\n/gm, '').replace(/^export /gm, '')).join('\n');
const css = inline(await readFile('public/styles.css', 'utf8'));
const embedded = Object.fromEntries(Object.entries(assets).filter(([key]) => !key.endsWith('.woff')));
const presentation = inline(await readFile('public/shell.html', 'utf8'))
  .replace('{{title}}', 'B’anne Bakery | Website demo')
  .replace('{{page}}', 'home')
  .replace(/\{\{(?:header|main|footer)\}\}/g, '')
  .replace(/  <link rel="modulepreload".*\n/, '')
  .replace(/  <link rel="stylesheet".*\n/, '')
  .replace(/  <script type="module" src="\/app.js"><\/script>/,
    () => '<style>' + css + '</style>')
  .replace('</body>', () => '<script>\nconst bundledAssets = ' + JSON.stringify(embedded) + ';\n' + js + '\n</script>\n</body>');
await writeFile(process.argv[2] || '../banne-bakery-preview.html', presentation);
