import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { renderStatic } from '../public/app.js';

const pages = { index: 'home', menu: 'menu', order: 'order', visit: 'visit', owner: 'owner', '404': '404' };
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
const shell = await readFile('public/shell.html', 'utf8');
await cp('public', 'dist', { recursive: true, filter: (path) => !path.endsWith('/shell.html') });
await Promise.all(Object.entries(pages).map(async ([name, page]) => {
  const values = { page, ...renderStatic(page) };
  const html = shell.replace(/\{\{(\w+)\}\}/g, (token, key) => values[key] ?? token);
  await writeFile('dist/' + name + '.html', html);
}));
