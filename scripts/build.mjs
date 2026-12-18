import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const pages = { index: ['home', 'B’anne Bakery | Japantown, San Jose'], menu: ['menu', 'Menu | B’anne Bakery'],
  order: ['order', 'Pickup Order | B’anne Bakery'], visit: ['visit', 'Visit | B’anne Bakery'],
  owner: ['owner', 'Owner | B’anne Bakery'], '404': ['404', 'Page not found | B’anne Bakery'] };
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
const shell = await readFile('public/shell.html', 'utf8');
await cp('public', 'dist', { recursive: true, filter: (path) => !path.endsWith('/shell.html') });
await Promise.all(Object.entries(pages).map(([name, [page, title]]) =>
  writeFile('dist/' + name + '.html', shell.replace('{{title}}', title).replace('{{page}}', page))));
