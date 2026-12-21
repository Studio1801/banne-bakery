import { readFile } from 'node:fs/promises';

const modules = [
  'public/seed.js', 'public/rules.js', 'lib/content.js', 'scripts/demo-adapter.js',
  'public/owner.js', 'public/demo-store.js', 'public/app.js'
];

export async function demoScript(assets = {}) {
  const sources = await Promise.all(modules.map((file) => readFile(file, 'utf8')));
  const bundle = sources.map((source) => source.replace(/^import .*\n/gm, '').replace(/^export /gm, '')).join('\n');
  return 'const bundledAssets = ' + JSON.stringify(assets) + ';\n' + bundle;
}
