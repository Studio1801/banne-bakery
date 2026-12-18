import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import api from '../api/index.js';
import { readFileSync } from 'node:fs';
const policy = JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;

const root = resolve('dist');
const mimes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.woff': 'font/woff', '.webp': 'image/webp', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8'
};

const server = createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, 'http://' + incoming.headers.host);
    if (url.pathname.startsWith('/api/')) {
      const method = incoming.method;
      const request = new Request(url, {
        method, headers: incoming.headers,
        ...(method === 'POST' ? { body: Readable.toWeb(incoming), duplex: 'half' } : {})
      });
      const response = await api.fetch(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
      else outgoing.end();
      return;
    }
    const pathname = decodeURIComponent(url.pathname).replace(/\/$/, '');
    const file = pathname === '' ? 'index.html' : pathname.replace(/^\/+/, '') + (extname(pathname) ? '' : '.html');
    let path = resolve(root, file);
    const exists = path.startsWith(root + sep) && await stat(path).then((entry) => entry.isFile(), () => false);
    if (!exists) path = resolve(root, '404.html');
    outgoing.writeHead(exists ? 200 : 404, { 'Content-Type': mimes[extname(path)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': policy });
    if (incoming.method === 'HEAD') outgoing.end();
    else createReadStream(path).pipe(outgoing);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end('Service unavailable');
  }
});
const port = Number(process.env.PORT || 4173);
server.listen(port, process.env.HOST || '0.0.0.0', () => console.log('B’anne Bakery at http://localhost:' + port));
