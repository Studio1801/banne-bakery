import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import * as storage from '../lib/storage.js';
import { initialSite, photosOf, validateDraft } from '../lib/content.js';
import { dateLabel, money, newOrder, timeLabel } from '../public/rules.js';
import * as site from '../lib/site.js';
import { loadReviews } from '../lib/reviews.js';

const cloud = Boolean(process.env.VERCEL);
const password = process.env.OWNER_PASSWORD || (!cloud ? 'banne-demo' : '');
// Without SESSION_SECRET, sessions are signed with a key derived from the Blob token, which only the server holds.
const sessionSecret = process.env.SESSION_SECRET || (process.env.BLOB_READ_WRITE_TOKEN ?
  createHash('sha256').update('banne-session:' + process.env.BLOB_READ_WRITE_TOKEN).digest('hex') : !cloud ? randomBytes(32).toString('hex') : '');
const ownerEnabled = Boolean(password && sessionSecret && (storage.ready || site.backend));
// No OWNER_PASSWORD set: the website editor is open without sign-in. Setting the password turns sign-in back on.
const openEditor = !process.env.OWNER_PASSWORD;
const editorActions = ['site', 'save', 'blob-upload', 'media-upload', 'reviews'];
const requestedLive = process.env.ORDER_MODE === 'live';
const emailReady = ['RESEND_API_KEY', 'ORDER_FROM_EMAIL', 'STEVE_ORDER_EMAIL'].every((key) => process.env[key]);
const mode = !storage.ready || (requestedLive && !emailReady) ? 'offline' : requestedLive ? 'live' : 'demo';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', ...headers }
  });
}

const fault = (error, status = 400) => json({ error }, status);
const digest = (value) => createHash('sha256').update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));
const signature = (value) => createHmac('sha256', sessionSecret).update(value + '.' + password).digest('base64url');
const cookie = (value, seconds) => 'banne_owner=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + seconds + (cloud ? '; Secure' : '');

function signedIn(request) {
  if (!ownerEnabled) return false;
  const value = request.headers.get('cookie')?.match(/(?:^|;\s*)banne_owner=([^;]+)/)?.[1];
  const [expires, signed] = (value || '').split('.');
  return /^\d{13}$/.test(expires) && Number(expires) > Date.now() && equal(signed || '', signature(expires));
}

async function body(request, max = 160000) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('Submit a JSON request.');
  if (Number(request.headers.get('content-length')) > max) throw new Error('That request is too large.');
  const text = await request.text();
  if (Buffer.byteLength(text) > max) throw new Error('That request is too large.');
  return JSON.parse(text);
}

async function siteState() {
  if (!storage.ready) return { raw: null, value: initialSite };
  const { raw, value } = await storage.get('site');
  return { raw, value: value ?? initialSite };
}

function fingerprint(request) {
  const ip = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for') || 'local';
  return digest(ip.split(',')[0].trim()).toString('hex').slice(0, 32);
}

function validImage(mime, bytes) {
  return (mime === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
    (mime === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) ||
    (mime === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP');
}

function emailText(order) {
  return [
    'B’anne Bakery pickup order ' + order.reference,
    'Pickup: ' + dateLabel(order.date) + ', ' + timeLabel(order.time) + ' Pacific',
    'Name: ' + order.name, 'Phone: ' + order.phone,
    '', ...order.items.map((item) => item.quantity + ' × ' + item.name + '  ' + money(item.quantity * item.cents)),
    '', 'Subtotal: ' + money(order.subtotal), 'Payment: pay at pickup', '',
    'Notes: ' + (order.notes || 'None')
  ].join('\n');
}

async function notifyOrder(entry) {
  if (entry.value.notification !== 'pending') return entry.value;
  const order = entry.value;
  const name = 'order-' + order.token;
  if (order.demo) {
    const updated = { ...order, notification: 'demo', demoEmail: emailText(order) };
    await storage.replace(name, entry.raw, updated);
    return updated;
  }
  if (!emailReady) return order;
  if (Date.now() - Date.parse(order.createdAt) >= 23 * 60 * 60 * 1000) return order;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(7000),
      headers: {
        Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'banne/' + order.token
      },
      body: JSON.stringify({
        from: process.env.ORDER_FROM_EMAIL, to: [process.env.STEVE_ORDER_EMAIL],
        subject: 'Pickup order ' + order.reference, text: emailText(order)
      })
    });
    if (!response.ok) return order;
    const updated = { ...order, notification: 'sent' };
    await storage.replace(name, entry.raw, updated);
    return updated;
  } catch { return order; }
}

async function orderRequest(request) {
  if (mode === 'offline') return fault('Online ordering is unavailable right now. Please call the bakery.', 503);
  if (!await storage.limit('orders:' + fingerprint(request), 60, 12)) return fault('Too many attempts. Please try again in a minute.', 429);
  const payload = await body(request, 12000);
  const token = typeof payload?.token === 'string' && /^[a-f0-9-]{36}$/i.test(payload.token) ? payload.token : '';
  if (!token) return fault('Please refresh checkout and try again.');
  const key = 'order-' + token;
  const requestHash = digest(JSON.stringify(payload)).toString('hex');
  let entry = await storage.get(key);
  if (!entry.value) {
    const { raw, value } = await siteState();
    const details = newOrder(payload, value.published);
    const order = {
      ...details, token, requestHash, reference: 'BA-' + randomBytes(4).toString('hex').toUpperCase(),
      createdAt: new Date().toISOString(), notification: 'pending', demo: mode === 'demo'
    };
    const stored = await storage.recordOrder(order, raw);
    if (!stored) return fault('The menu just changed. Review your bag and try again.', 409);
    entry = await storage.get(key);
  }
  if (entry.value.requestHash !== requestHash) return fault('Start a new checkout to place a different order.', 409);
  const { reference, date, time, items, subtotal, demo, notification } = await notifyOrder(entry);
  return json({ reference, date, time, items, subtotal, demo, notification }, 201);
}

async function editorRoute(action, request) {
  if (action === 'reviews') return json(await loadReviews({ fresh: new URL(request.url).searchParams.get('fresh') === '1' }));
  if (action === 'site') {
    const content = await site.loadSite({ fresh: true });
    return json({ content, backend: site.backend, problem: site.storageProblem });
  }
  if (action === 'save') {
    const input = await body(request, 600000);
    return json({ content: await site.saveSite(input.content) });
  }
  if (action === 'blob-upload') {
    if (site.backend !== 'blob') return fault('Uploads go through the local server in development.', 409);
    return json(await site.uploadToken(request, await body(request, 20000)));
  }
  if (action === 'media-upload') {
    const { mime, base64 } = await body(request, 60 * 1024 * 1024);
    return json({ src: await site.saveLocalMedia(mime, base64) }, 201);
  }
  return fault('Page not found.', 404);
}

async function ownerRoute(action, request) {
  if (editorActions.includes(action) && (openEditor || signedIn(request))) return editorRoute(action, request);
  if (!ownerEnabled) return fault('Owner access is awaiting setup.', 503);
  if (action === 'login') {
    if (!await storage.limit('login:' + fingerprint(request), 600, 8)) return fault('Too many attempts. Try again in 10 minutes.', 429);
    const input = await body(request, 2048);
    if (typeof input.password !== 'string' || !equal(input.password, password)) return fault('That password did not match.', 401);
    const lifetime = 8 * 60 * 60;
    const expires = String(Date.now() + lifetime * 1000);
    return json({ ok: true }, 200, { 'Set-Cookie': cookie(expires + '.' + signature(expires), lifetime) });
  }
  if (!signedIn(request)) return fault('Sign in to view the owner page.', 401);
  if (action === 'logout') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  if (action === 'orders') return json({ orders: await storage.latestOrders() });
  if (action === 'retry') {
    const { token } = await body(request, 2048);
    if (typeof token !== 'string' || !/^[a-f0-9-]{36}$/i.test(token)) return fault('Order unavailable.', 404);
    const entry = await storage.get('order-' + token);
    if (!entry.value) return fault('Order unavailable.', 404);
    const order = await notifyOrder(entry);
    if (order.notification === 'pending') return fault('Email is still pending. Use the order details here to follow up.', 503);
    return json({ ok: true });
  }
  if (action === 'upload') {
    const { mime, base64 } = await body(request, 1250000);
    const bytes = typeof base64 === 'string' ? Buffer.from(base64, 'base64') : Buffer.alloc(0);
    if (bytes.length > 900000 || !validImage(mime, bytes)) return fault('Choose a JPEG, PNG, or WebP photo under 900 KB.');
    const id = randomUUID();
    await storage.put('photo-' + id, { mime, base64 });
    return json({ src: '/api/photo?id=' + id }, 201);
  }
  const { raw, value } = await siteState();
  if (action === 'editor') return json(value);
  const input = await body(request);
  if (input.revision !== value.revision) return fault('Another tab saved changes. Reopen the editor and try again.', 409);
  const next = { ...value, revision: value.revision + 1 };
  if (action === 'draft') {
    next.draft = validateDraft(input.content);
    const assets = [...new Set(photosOf(next.draft).map(({ src }) => src).filter((src) => src.startsWith('/api/photo?id=')))];
    const found = await Promise.all(assets.map((src) => storage.get('photo-' + src.split('=')[1])));
    if (found.some((item) => !item.value)) return fault('A photo could not be found. Upload it again.');
  }
  if (action === 'publish') {
    if (!value.draft) return fault('Save and preview a draft before publishing.', 409);
    next.published = value.draft;
    next.draft = null;
  }
  if (action === 'discard') next.draft = null;
  if (!await storage.replace('site', raw, next)) return fault('Another tab saved changes. Reopen the editor and try again.', 409);
  return json(next);
}

const actions = {
  content: 'GET', editor: 'GET', orders: 'GET', photo: 'GET',
  order: 'POST', login: 'POST', logout: 'POST', draft: 'POST', publish: 'POST',
  discard: 'POST', upload: 'POST', retry: 'POST',
  session: 'GET', reviews: 'GET', 'order-status': 'GET', site: 'GET', media: 'GET', save: 'POST', 'blob-upload': 'POST', 'media-upload': 'POST'
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.split('/').at(-1);
    const action = path === 'index' ? url.searchParams.get('action') : path;
    if (!Object.hasOwn(actions, action)) return fault('Page not found.', 404);
    if (request.method !== actions[action]) return fault('Method not allowed.', 405);
    if (request.method === 'POST' && (request.headers.get('sec-fetch-site') === 'cross-site' ||
      (request.headers.has('origin') && request.headers.get('origin') !== url.origin))) return fault('Open the bakery site directly and try again.', 403);
    try {
      if (action === 'content') {
        if (site.backend) {
          const content = site.publicContent(await site.loadSite());
          // Shared caches keep this for a minute, so storage is read rarely however busy the site gets.
          return json({ content, mode, draft: false }, 200, site.storageProblem ? {} : { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' });
        }
        // No server storage: the editor publishes in the browser, so pages add the browser's copy on top of these defaults.
        if (cloud || process.env.SITE_STORAGE === 'browser') return json({ content: site.publicContent(await site.loadSite()), mode, draft: false, editor: 'browser' });
        const { value } = await siteState();
        const draft = url.searchParams.get('draft') === '1';
        if (draft && !signedIn(request)) return fault('Sign in to preview this draft.', 401);
        return json({ content: draft && value.draft ? value.draft : value.published, mode, draft });
      }
      if (action === 'order-status') {
        const found = await site.findOrder((url.searchParams.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
        if (!found) return fault('We couldn’t find an order with that code.', 404);
        return json({ order: found }, 200, { 'Cache-Control': 'no-store' });
      }
      if (action === 'session') return json({ enabled: ownerEnabled || openEditor, open: openEditor, signedIn: openEditor || signedIn(request), backend: site.backend, needsPassword: !password });
      if (action === 'media') {
        const file = await site.readLocalMedia(url.searchParams.get('f') || '');
        if (!file) return fault('File not found.', 404);
        return new Response(file.bytes, { headers: { 'Content-Type': file.type, 'Cache-Control': 'private, max-age=60' } });
      }
      if (action === 'order') return orderRequest(request).catch(handleError);
      if (action === 'photo') {
        const id = url.searchParams.get('id') || '';
        if (!/^[a-f0-9-]{36}$/i.test(id) || !storage.ready) return fault('Photo not found.', 404);
        if (!signedIn(request)) {
          const { value } = await siteState();
          if (!photosOf(value.published).some(({ src }) => src === '/api/photo?id=' + id)) return fault('Photo not found.', 404);
        }
        const { value } = await storage.get('photo-' + id);
        if (!value) return fault('Photo not found.', 404);
        return new Response(Buffer.from(value.base64, 'base64'), {
          headers: { 'Content-Type': value.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' }
        });
      }
      return await ownerRoute(action, request);
    } catch (error) { return handleError(error); }
  }
};

function handleError(error) {
  if (error instanceof SyntaxError) return fault('The request could not be read.');
  if (error.message.startsWith('Storage') || error.name === 'TimeoutError' || error instanceof TypeError) {
    return fault('The bakery system is temporarily unavailable. Please try again.', 503);
  }
  return fault(error.message);
}
