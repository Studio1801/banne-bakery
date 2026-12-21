import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { renderStatic } from '../public/app.js';
import { demoScript } from './demo-bundle.mjs';
import { build } from 'esbuild';

const pages = { index: 'home', menu: 'menu', order: 'order', visit: 'visit', story: 'story', events: 'events', 'order-status': 'order-status', owner: 'owner', '404': '404' };
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
const shell = await readFile('public/shell.html', 'utf8');
await cp('public', 'dist', { recursive: true, filter: (path) => !path.endsWith('/shell.html') });
await Promise.all(Object.entries(pages).map(async ([name, page]) => {
  const values = { page, ...renderStatic(page) };
  const html = shell.replace(/\{\{(\w+)\}\}/g, (token, key) => values[key] ?? token);
  await writeFile('dist/' + name + '.html', html);
}));

const demoHtml = shell
  .replace(/\{\{title\}\}/, 'B’anne Bakery | Presentation demo')
  .replace(/\{\{page\}\}/, 'home')
  .replace(/\{\{(?:header|main|footer)\}\}/g, '')
  .replaceAll('/app.js', '/presentation.js')
  .replace('</head>', '  <meta name="robots" content="noindex, nofollow">\n</head>')
  .replace(/<noscript>.*<\/noscript>/, '<noscript><p class="page-width">Enable JavaScript to walk through the presentation demo.</p></noscript>');
await Promise.all([
  writeFile('dist/demo.html', demoHtml), writeFile('dist/presentation.js', await demoScript())
]);

// Dashboard upload helper, bundled for the browser.
await build({ entryPoints: ['scripts/blob-entry.js'], bundle: true, format: 'esm', platform: 'browser', minify: true,
  outfile: 'dist/vendor/blob-upload.js', logLevel: 'warning' });

// Every deploy gets fresh file addresses, so browsers never run an old copy of the site or the editor.
{
  const { readdir } = await import('node:fs/promises');
  const version = (process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())).slice(0, 10);
  const tag = (path) => path + '?v=' + version;
  const files = (await readdir('dist')).filter((name) => /\.(html|js)$/.test(name));
  await Promise.all(files.map(async (name) => {
    const file = 'dist/' + name;
    const source = await readFile(file, 'utf8');
    const next = name.endsWith('.html')
      ? source.replace(/((?:src|href)=")(\/(?:app|dashboard|presentation)\.js|\/(?:styles|dashboard)\.css)(")/g, (match, start, path, end) => start + tag(path) + end)
      : source.replace(/(from\s+|import\()(['"])(\.?\/(?:seed|rules|owner|demo-store|app)\.js)\2/g, (match, start, quote, path) => start + quote + tag(path) + quote);
    if (next !== source) await writeFile(file, next);
  }));
}
