import { groups, seed, shop } from './seed.js';
import { dateLabel, dayNames, localClock, money, pickupDates, slotsFor, timeLabel, weekdays } from './rules.js';
import { mountOwner } from './owner.js';
import { readPublished, resolveMedia } from './demo-store.js';

const browser = typeof window !== 'undefined';
const portable = browser && Boolean(window.banneDemoRequest);
const pages = { home: 'B’anne Bakery | Japantown, San Jose', menu: 'Menu | B’anne Bakery',
  order: 'Pickup Order | B’anne Bakery', visit: 'Visit | B’anne Bakery', story: 'Our story | B’anne Bakery', owner: 'Owner | B’anne Bakery',
  events: 'Events & catering | B’anne Bakery', 'order-status': 'Your catering order | B’anne Bakery',
  '404': 'Page not found | B’anne Bakery' };
const publicPaths = new Map([['/', 'home'], ['/menu', 'menu'], ['/order', 'order'], ['/visit', 'visit'], ['/story', 'story'], ['/events', 'events'], ['/order-status', 'order-status']]);
let params = new URLSearchParams(browser ? location.search : '');
let page = browser ? (portable ? params.get('page') || 'home' : document.body.dataset.page) : 'home';
if (!Object.hasOwn(pages, page)) page = '404';
const draft = browser && params.get('draft') === '1' && page !== 'owner';
// Inside the editor's preview pane the site shows unpublished content sent by the editor, never the live copy.
const previewing = browser && !portable && params.get('preview') === '1' && window.parent !== window;
let navigateTo = null;
let editorMode = ''; // 'browser' when the editor publishes into this browser (demo)
let contentReady = false;
const main = browser ? document.querySelector('#main') : null;
const arrow = '<span aria-hidden="true">↗</span>';
let content = seed;
let mode = 'pending';
let activePhoto = 0;
let wantedPhoto = 0;
let photoRevision = 0;
let token = browser ? newToken() : '';
const cartKey = portable ? 'banne-demo-cart' : 'banne-cart';
const cart = browser ? readCart() : new Map();

function newToken() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte, index) =>
    ([4, 6, 8, 10].includes(index) ? '-' : '') + byte.toString(16).padStart(2, '0')).join('');
}

function readCart() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(cartKey) || '{}');
    return new Map(Object.entries(stored).filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0 && quantity <= 20));
  } catch { return new Map(); }
}

function persistCart() {
  try { sessionStorage.setItem(cartKey, JSON.stringify(Object.fromEntries(cart))); } catch {}
}

export const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function url(path = '/', extra = '') {
  const name = path === '/' ? 'home' : path.slice(1);
  const query = new URLSearchParams(extra);
  if (draft && path !== '/owner') query.set('draft', '1');
  if (portable) query.set('page', name);
  const here = portable ? '' : path;
  return here + (query.size ? '?' + query : '');
}

export async function request(action, payload) {
  if (portable) return window.banneDemoRequest(action, payload);
  const response = await fetch('/api/' + action, payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'Please try again in a moment.'), { status: response.status });
  return result;
}

const asset = (path) => portable && String(path).startsWith('/assets/') ? window.banneDemoAsset(path) : path;

function image(photo, attrs = '') {
  if (!photo) return '';
  return '<img src="' + esc(asset(photo.src)) + '" alt="' + esc(photo.alt) + '" ' + attrs + '>';
}

const logo = '<img src="' + asset('/assets/logo.svg') + '" alt="B’anne Bakery" width="215" height="74">';
const footerLogo = '<img src="' + asset('/assets/logo-footer.svg') + '" alt="B’anne Bakery" width="215" height="74">';
const count = () => [...cart.values()].reduce((n, quantity) => n + quantity, 0);
// Ordering happens on B’anne’s existing SpotOn storefront.
// Business details come from the dashboard; shop holds the current values.
let orderUrl = shop.currentOrder;
let phone = '';
let address = '';
function applyBusiness() {
  const info = { ...seed.business, ...(content.business || {}) };
  Object.assign(shop, { street: info.street, city: info.city, phone: info.phone, instagram: info.instagram, maps: info.maps, email: info.email || '',
    currentOrder: info.orderUrl, tel: '+1' + info.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '') });
  orderUrl = esc(shop.currentOrder);
  phone = '<a href="tel:' + esc(shop.tel) + '">' + esc(shop.phone) + '</a>';
  address = esc(shop.street) + '<br>' + esc(shop.city);
}
applyBusiness();
const orderLink = (label = 'Order pickup') => '<a class="button" href="' + orderUrl + '">' + label + arrow + '</a>';

function headerMarkup() {
  const presentation = portable ? '<div class="presentation-banner">Presentation demo <span>Sample orders and edits stay in this browser.</span></div>' : '';
  return presentation + (draft ? '<div class="draft-banner">Owner draft <a href="' + url('/owner') + '">Back to editor ' + arrow + '</a></div>' : '') +
    '<header class="masthead"><div class="page-width nav"><a class="brand" href="' + url('/') + '">' + logo +
    '</a><nav aria-label="Main navigation">' +
    [['/menu', 'Menu', 'menu'], ['/story', 'Story', 'story'], ['/events', 'Events', 'events'], ['/visit', 'Visit', 'visit']].map(([href, label, id]) =>
      '<a class="nav-link" href="' + (href.startsWith('/#') ? url('/') + href.slice(1) : url(href)) + '"' + (id && page === id ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') +
    '<a class="button nav-order" href="' + orderUrl + '">Order' + arrow + '<span class="cart-count" hidden>0</span></a></nav></div></header>';
}

function footerMarkup() {
  return '<footer class="site-footer"><div class="page-width footer-top">' +
    '<a href="' + url('/') + '" class="footer-logo">' + footerLogo + '</a><p>' + address + '</p><p>' + esc(hoursSummary()) + '<br>' + phone + (shop.email ? '<br>' + emailLink() : '') +
    '</p><a href="' + esc(shop.instagram) + '">Instagram ' + arrow + '</a></div><div class="page-width footer-end">' +
    '<span>© B’anne Bakery</span><div><a href="' + shop.privacy + '">Privacy</a> <a href="' + shop.terms +
    '">Terms</a> <a href="/dashboard">Owner</a></div></div></footer>';
}

function hoursSummary() {
  const open = weekdays.filter((day) => content.hours[day]);
  if (!open.length) return 'Check special hours';
  const same = open.every((day) => content.hours[day].join() === content.hours[open[0]].join());
  const regular = open.join() === '4,5,6,0';
  if (same && regular) {
    const [from, to] = content.hours[4];
    return 'Thu to Sun · ' + timeLabel(from) + ' to ' + timeLabel(to);
  }
  return same && open.length === 7 ? 'Daily · ' + content.hours[open[0]].map(timeLabel).join(' to ') : 'See opening hours';
}

function itemPhoto(item) {
  return image(item.photo, 'loading="lazy" width="600" height="338"');
}

const caseItems = {
  '/assets/case-croissant.webp': 'croissant',
  '/assets/case-yuzu.webp': 'yuzu',
  '/assets/case-batard.webp': 'batard'
};

const groupSamples = { bread: 'batard', pastry: 'fruit-tart', lunch: 'salami-swiss', drinks: 'latte' };

function groupPhoto(id) {
  const original = content.items.find((item) => item.id === id)?.photo;
  const bakeryPhoto = seed.items.find((item) => item.id === id)?.photo;
  const photo = original && original.src !== bakeryPhoto?.src ? original :
    { src: '/assets/case-' + id + '.webp', alt: bakeryPhoto?.alt || '' };
  return image(photo, 'loading="lazy" width="340" height="340"');
}

function helpLink() {
  return mode === 'offline' && !draft ? '<p class="notice">This site is awaiting order setup. <a href="' + shop.currentOrder + '">Order from the bakery ' + arrow + '</a></p>' : '';
}

function menuIndex() {
  return '<div class="menu-index">' + groups.map((group) => {
    const id = groupSamples[group.id];
    const item = content.items.find((entry) => entry.id === id);
    const line = item.soldOut ? 'Sold out' : money(item.cents);
    const total = content.items.filter((entry) => entry.group === group.id).length;
    return '<a class="counter-item" data-group="' + group.id + '" href="' + url('/menu', 'group=' + group.id) + '"><span class="counter-art">' + groupPhoto(id) +
      '<span class="counter-peek" aria-hidden="true"></span></span><span class="counter-caption"><strong>' + esc(group.name) + '</strong>' + arrow +
      '</span><span class="counter-spec"><small data-peek-name>' + esc(item.name) + '</small><small data-peek-price>' + esc(line) + '</small></span>' +
      '<span class="counter-count">' + total + ' items</span></a>';
  }).join('') + '</div>';
}

// Photos stored before the full-bleed hero were product cutouts. Fall back to the bread photos for those.
const backdrops = [
  { src: '/assets/hero-loaves.webp', alt: 'B’anne loaves, scones and buns laid out on linen' },
  { src: '/assets/hero-baskets.webp', alt: 'Sourdough loaves in woven baskets' },
  { src: '/assets/hero-dough.webp', alt: 'Hands shaping dough on a wooden bench' }
];
function splitSection() {
  const split = content.split;
  return '<section class="split"><div class="split-photo">' + image(split.photo, 'width="1400" height="1400" loading="lazy"') +
    '<img class="split-mark" src="' + asset('/assets/logo-white.svg') + '" alt="" width="215" height="74"></div>' +
    '<div class="split-copy">' + spiral.replace('card-spiral', 'split-spiral') +
    '<div class="split-meta"><span>Bread, pastry<br>and coffee</span><span>' + esc(shop.street.split(',')[0]) + '<br>Japantown</span><span>' +
    esc(hoursSummary()).replace(' · ', '<br>') + '</span></div>' +
    '<div class="split-words"><h2>' + esc(split.title) + '</h2>' + (split.text ? '<p>' + esc(split.text) + '</p>' : '') +
    '<div class="split-links">' + (split.link ? '<a class="split-link" href="' + url('/story') + '">' + esc(split.link) + ' ' + arrow + '</a>' : '') +
    '<a class="split-link" href="' + url('/menu') + '">See the menu ' + arrow + '</a></div></div></div></section>';
}

function reelSection() {
  const reels = content.reels.filter((reel) => reel.video);
  if (!reels.length) return '';
  const handle = '@' + (shop.instagram.match(/instagram\.com\/([^/?#]+)/)?.[1] || 'instagram');
  return '<section class="reels" aria-labelledby="reels-title"><div class="reels-head"><div><h2 id="reels-title">' + esc(content.reelsTitle) + '</h2>' +
    '<p>Short clips from the counter, also on Instagram.</p></div>' +
    '<a href="' + esc(shop.instagram) + '">Follow ' + esc(handle) + ' ' + arrow + '</a></div><div class="reels-track" tabindex="0" aria-label="Bakery videos">' +
    reels.map((reel) => '<figure class="reel"><div class="reel-frame"><video muted loop playsinline preload="none" poster="' + esc(asset(reel.poster || '')) +
      '" aria-label="Video: ' + esc(reel.title) + '"><source src="' + esc(asset(reel.video)) + '"></video>' +
      '<button type="button" class="reel-toggle" data-reel aria-pressed="false" aria-label="Play ' + esc(reel.title) + '"></button></div>' +
      '<figcaption>' + esc(reel.title) + '</figcaption></figure>').join('') + '</div></section>';
}

function hookReels() {
  const videos = [...main.querySelectorAll('.reel video')];
  if (!videos.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const held = new Set(); // videos the visitor paused themselves
  const sync = (video) => {
    const button = video.parentElement.querySelector('[data-reel]');
    const title = video.getAttribute('aria-label').replace('Video: ', '');
    button.setAttribute('aria-pressed', String(!video.paused));
    button.setAttribute('aria-label', (video.paused ? 'Play ' : 'Pause ') + title);
    video.closest('.reel').classList.toggle('is-playing', !video.paused);
  };
  videos.forEach((video) => { video.addEventListener('play', () => sync(video)); video.addEventListener('pause', () => sync(video)); });
  // Clips play while they are on screen and stop when scrolled away, so only a few download.
  if (!still && 'IntersectionObserver' in window) {
    const watch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting && !held.has(target)) target.play().catch(() => {});
      else if (!isIntersecting) target.pause();
    }), { threshold: .6 });
    videos.forEach((video) => watch.observe(video));
  }
  const track = main.querySelector('.reels-track');
  track.addEventListener('click', (event) => {
    const button = event.target.closest('[data-reel]');
    if (!button) return;
    const video = button.parentElement.querySelector('video');
    if (video.paused) { held.delete(video); video.play().catch(() => {}); }
    else { held.add(video); video.pause(); }
  });
}

// Our story, in the bakery’s own words from bannebakery.com/our-story, with their photos.
function storyPhoto(src, alt, caption, size) {
  return '<figure class="story-figure">' + image({ src, alt }, 'loading="lazy" ' + size) + (caption ? '<figcaption>' + caption + '</figcaption>' : '') + '</figure>';
}

function storyText(text) {
  return String(text || '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).map((part) => '<p>' + esc(part) + '</p>').join('');
}

function storyPage() {
  const story = content.story;
  let flip = false;
  return '<article class="story-page">' +
    '<header class="page-width story-head"><h1>' + esc(story.title) + '</h1>' + (story.lede ? '<p class="story-lede">' + esc(story.lede) + '</p>' : '') +
    storyText(story.intro) + '</header>' +
    (story.topPhoto ? '<div class="story-wide">' + storyPhoto(story.topPhoto.src, story.topPhoto.alt, '', 'width="1294" height="690"') + '</div>' : '') +
    story.sections.map((section) => {
      const heading = section.heading ? '<h2>' + esc(section.heading) + '</h2>' : '';
      if (!section.photo) return '<section class="page-width story-text">' + heading + storyText(section.text) + '</section>';
      const figure = storyPhoto(section.photo.src, section.photo.alt, esc(section.caption || ''), 'width="1200" height="900"');
      const words = '<div>' + heading + storyText(section.text) + '</div>';
      flip = !flip;
      return '<section class="page-width story-split' + (flip ? '' : ' is-flipped') + '">' + (flip ? figure + words : words + figure) + '</section>';
    }).join('') +
    (story.endPhotos.length ? '<div class="page-width story-pair">' + story.endPhotos.map((photo) => storyPhoto(photo.src, photo.alt, '', 'width="1000" height="1000"')).join('') + '</div>' : '') +
    '<div class="page-width story-end"><a class="button" href="' + url('/menu') + '">See the menu ' + arrow + '</a><a href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></div></article>';
}

// ---------- Events & catering ----------

const cleanCode = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const showCode = (code) => code.length === 8 ? code.slice(0, 4) + '-' + code.slice(4) : code;
const inUtc = (date, options) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));
const emailLink = (label) => '<a href="mailto:' + esc(shop.email) + '">' + esc(label || shop.email) + '</a>';

function eventsPage() {
  const today = localClock().date;
  const upcoming = (content.events || []).map((event, index) => ({ ...event, index }))
    .filter((event) => event.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const photo = content.catering.photo;
  const row = (name, title, body, id) => '<section class="events-row ' + name + '" aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2><div>' + body + '</div></section>';
  return '<div class="page-width subpage events-page"><header class="page-heading"><h1>' + esc(content.eventsTitle) + '</h1>' +
    (content.eventsIntro ? '<p>' + esc(content.eventsIntro) + '</p>' : '') + '</header>' +
    (photo ? '<figure class="events-photo">' + image(photo, 'width="1700" height="581"') + '</figure>' : '') +
    cateringBlock() +
    row('events-list', 'Coming up', upcoming.length ? '<ol>' + upcoming.map((event) => {
      const when = [event.time, event.place].filter(Boolean).map(esc).join(', ');
      return '<li class="event" data-event="' + event.index + '"><time class="event-date" datetime="' + esc(event.date) + '">' +
        inUtc(event.date, { weekday: 'short', month: 'short', day: 'numeric' }) + '</time>' +
        '<div class="event-body"><h3>' + esc(event.name) + '</h3>' + (when ? '<p class="event-when">' + when + '</p>' : '') +
        (event.text ? '<p>' + esc(event.text) + '</p>' : '') + (event.link ? '<a href="' + esc(event.link) + '">Details ' + arrow + '</a>' : '') + '</div></li>';
    }).join('') + '</ol>'
      : '<p class="events-empty">Nothing on the calendar right now. New dates go up here and on <a href="' + esc(shop.instagram) + '">Instagram</a>.</p>', 'events-coming') +
    row('events-check', 'Your order', '<p>Already planned something with us? Enter the code from your order link to see quantities and progress.</p>' +
      codeForm('', 'catering'), 'events-check') + '</div>';
}

function cateringBlock() {
  const catering = content.catering;
  return '<section class="events-row catering" aria-labelledby="catering-title"><h2 id="catering-title">' + esc(catering.title) + '</h2><div>' +
    (catering.text ? '<p class="catering-lede">' + esc(catering.text) + '</p>' : '') +
    '<dl class="catering-contact"><div><dt>Call</dt><dd><a href="tel:' + esc(shop.tel) + '">' + esc(shop.phone) + '</a></dd></div>' +
    (shop.email ? '<div><dt>Email</dt><dd><a href="mailto:' + esc(shop.email) + '?subject=Catering">' + esc(shop.email) + '</a></dd></div>' : '') + '</dl>' +
    '<p class="catering-after">Once we’ve settled the details, you get a private page that shows your order and where it’s at.</p></div></section>';
}

function codeForm(label, name, value = '') {
  return '<form class="code-form" action="' + url('/order-status') + '" method="get" data-code-form><label for="code-' + name + '"' + (label ? '' : ' class="visually-hidden"') + '>' + (label || 'Order code') + '</label>' +
    '<div class="code-row"><input id="code-' + name + '" name="code" value="' + esc(value) + '" placeholder="Order code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" required>' +
    '<button class="button" type="submit">Check order</button></div></form>';
}

function hookCodeForms() {
  main.querySelectorAll('[data-code-form]').forEach((form) => form.addEventListener('submit', (event) => {
    const code = cleanCode(form.elements.code.value);
    event.preventDefault();
    if (!code) return form.elements.code.focus();
    const address = new URL(url('/order-status', 'code=' + code), location.href);
    if (!navigateTo) { location.href = address; return; }
    if (!navigateTo(address)) { orderLookup.code = ''; drawPage(); }
  }));
}

const statusSteps = (fulfilment) => [['received', 'Order received'], ['confirmed', 'Confirmed'], ['baking', 'Baking'],
  ['ready', fulfilment === 'delivery' ? 'Out for delivery' : 'Ready for pickup'], ['done', fulfilment === 'delivery' ? 'Delivered' : 'Picked up']];
let orderLookup = { code: '', state: 'idle', order: null, seq: 0 };

function statusPage() {
  const code = cleanCode(params.get('code'));
  if (previewing && code) {
    const found = (content.orders || []).find((entry) => entry.code === code) || null;
    orderLookup = { ...orderLookup, code, state: found ? 'found' : 'missing', order: found };
  } else if (orderLookup.code !== code) orderLookup = { ...orderLookup, code, state: code ? 'loading' : 'idle', order: null };
  const { state, order } = orderLookup;
  const wrap = (inner) => '<div class="page-width subpage status-page">' + inner + '</div>';
  if (state === 'idle') return wrap('<header class="page-heading"><h1>Check your order</h1><p>Enter the code from your catering order link to see your quantities and where your order is.</p></header>' +
    codeForm('Order code', 'status'));
  if (state === 'loading') return wrap('<p class="status-loading" role="status">Looking up order ' + esc(showCode(code)) + '…</p>');
  if (state !== 'found') return wrap('<header class="page-heading"><h1>' + (state === 'error' ? 'Your order didn’t load.' : 'We couldn’t find that order.') + '</h1><p>' +
    (state === 'error' ? 'Please try again in a moment' : 'Check the code against your link') + ', or call us at ' + phone + '.</p></header>' + codeForm('Order code', 'status', showCode(code)));
  const steps = statusSteps(order.fulfilment);
  const at = steps.findIndex(([id]) => id === order.status);
  const total = order.items.reduce((sum, item) => sum + item.qty, 0);
  const where = order.fulfilment === 'delivery' ? 'Delivery' + (order.place ? ' to ' + esc(order.place) : '') : 'Pickup at the bakery, ' + esc(shop.street.split(',')[0]);
  const updated = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' })
    .format(new Date(order.updated)).replace(' AM', ' am').replace(' PM', ' pm');
  return wrap('<header class="status-head"><p class="status-for">Catering order ' + esc(showCode(order.code)) + (order.client ? ' for ' + esc(order.client) : '') + '</p>' +
    '<h1>' + esc(order.event) + '</h1><p class="status-when"><strong>' + inUtc(order.date, { weekday: 'long', month: 'long', day: 'numeric' }) +
    (order.time ? ', ' + timeLabel(order.time) : '') + '</strong>' + where + '</p></header>' +
    '<ol class="status-track" aria-label="Order progress">' + steps.map(([id, label], index) => '<li class="' + (index < at ? 'is-done' : index === at ? 'is-now' : 'is-next') + '"' +
      (index === at ? ' aria-current="step"' : '') + '><span class="status-dot" aria-hidden="true"></span><span class="status-label">' + label + '</span></li>').join('') + '</ol>' +
    '<div class="status-body"><section class="status-note"><h2>From the bakery</h2>' + (order.note ? storyText(order.note) : '<p>We’ll post updates here as your order moves along.</p>') +
    '<p class="status-updated">Updated ' + esc(updated) + '</p></section>' +
    '<section class="status-items"><h2>Your order</h2>' + (order.items.length ? '<ul>' + order.items.map((item) =>
      '<li><span class="status-qty">' + item.qty + '</span><span>' + esc(item.name) + '</span></li>').join('') + '</ul>' +
      '<p class="status-total"><span>Total</span><strong>' + total + ' item' + (total === 1 ? '' : 's') + '</strong></p>' : '<p>We’re still putting the list together.</p>') + '</section></div>' +
    '<p class="status-help">Questions or changes? Call ' + phone + (shop.email ? ' or email ' + emailLink() : '') + ', and mention order ' + esc(showCode(order.code)) + '.</p>');
}

// Looks up the order in the URL. In the demo, orders published from the editor live in this browser.
async function loadOrder() {
  if (page !== 'order-status' || previewing) return;
  const code = cleanCode(params.get('code'));
  const seq = ++orderLookup.seq;
  if (!code) return;
  const local = (content.orders || []).find((entry) => entry.code === code) || null;
  let found = null;
  let state = 'missing';
  try {
    found = editorMode === 'browser' ? local : (await request('order-status?code=' + code)).order;
  } catch (error) {
    if (error.status === 404) found = local; else state = 'error';
  }
  if (seq !== orderLookup.seq || page !== 'order-status' || cleanCode(params.get('code')) !== code) return;
  const next = { code, state: found ? 'found' : state, order: found, seq };
  if (stable({ ...next, seq: 0 }) === stable({ ...orderLookup, seq: 0 })) return;
  orderLookup = next;
  main.innerHTML = statusPage();
  hookCodeForms();
}

// Hovering a counter card flips through what is in that group.
function hookCounter() {
  main.querySelectorAll('.counter-item').forEach((card) => {
    const items = content.items.filter((item) => item.group === card.dataset.group && item.photo && !item.soldOut);
    const peek = card.querySelector('.counter-peek');
    const name = card.querySelector('[data-peek-name]');
    const price = card.querySelector('[data-peek-price]');
    const first = { name: name.textContent, price: price.textContent };
    let timer;
    let step = 0;
    const flip = () => {
      const item = items[step++ % items.length];
      peek.innerHTML = image(item.photo, 'width="600" height="338"').replace(/alt="[^"]*"/, 'alt=""');
      name.textContent = item.name;
      price.textContent = item.cents === null ? '' : money(item.cents);
    };
    const begin = () => {
      if (!items.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      card.classList.add('is-peeking'); flip(); clearInterval(timer); timer = setInterval(flip, 850);
    };
    const end = () => {
      clearInterval(timer); card.classList.remove('is-peeking'); step = 0;
      name.textContent = first.name; price.textContent = first.price;
    };
    card.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') begin(); });
    card.addEventListener('pointerleave', end);
    card.addEventListener('focus', begin);
    card.addEventListener('blur', end);
  });
}

const heroPhotos = () => content.photos.some(({ src }) => caseItems[src]) ? backdrops : content.photos;
let heroTimer;
let heroPaused = false;

const photoCache = new Map();

function decodePhoto(src) {
  if (!photoCache.has(src)) {
    const picture = new Image();
    picture.src = src;
    photoCache.set(src, picture.decode().then(() => true, () => {
      photoCache.delete(src);
      return false;
    }));
  }
  return photoCache.get(src);
}

async function showPhoto(index) {
  wantedPhoto = index;
  const revision = ++photoRevision;
  const photos = heroPhotos();
  const ready = await decodePhoto(asset(photos[index].src));
  if (revision !== photoRevision || page !== 'home') return;
  if (!ready) { wantedPhoto = activePhoto; return; }
  activePhoto = index;
  main.querySelectorAll('.hero-slide').forEach((slide) => {
    const on = Number(slide.dataset.index) === index;
    slide.classList.toggle('is-active', on);
    if (on) { slide.classList.remove('is-zooming'); void slide.offsetWidth; slide.classList.add('is-zooming'); }
  });
  main.querySelectorAll('[data-slide]').forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.slide) === index)));
  main.querySelectorAll('[data-slide]').forEach((button) => { button.classList.remove('is-running'); });
  if (!heroPaused) main.querySelector('[data-slide="' + index + '"]')?.classList.add('is-running');
}

function home() {
  const photos = heroPhotos();
  return '<section class="home-hero" aria-label="B’anne Bakery in Japantown"><div class="hero-slides" aria-hidden="true">' +
    photos.map((photo, index) => '<div class="hero-slide' + (index === activePhoto ? ' is-active is-zooming' : '') + '" data-index="' + index + '">' +
      image(photo, 'width="1920" height="656" draggable="false" alt=""' + (index ? ' loading="lazy"' : ' fetchpriority="high"')).replace(/alt="[^"]*" /, '') + '</div>').join('') +
    '</div><div class="hero-card"><div class="hero-meta"><span>Bread, pastry<br>and coffee</span><span>Japantown<br>San Jose</span><span>' +
    esc(hoursSummary()).replace(' · ', '<br>') + '</span></div><div class="hero-mark"><p class="location">224 Jackson Street</p><div class="hero-wordmark">' + logo + '</div></div>' +
    '<div class="hero-copy"><h1>' + esc(content.title).replaceAll('\n', '<br>') + '</h1><p class="hero-intro">' + esc(content.intro) + '</p>' + orderLink() + '</div></div>' +
    '<div class="hero-bar"><span></span>' +
    '<a class="hero-hours" href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></div></section>' +
    reelSection() + splitSection() +
    '<div class="home-visit-wrap"><section class="page-width home-visit"><div class="home-visit-lead"><h2>' + esc(content.visitTitle) + '</h2>' +
    '<a class="button" href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></div>' + mapFrame() +
    '<dl class="visit-facts"><div><dt>Address</dt><dd>' + address + '</dd></div>' +
    '<div><dt>Open</dt><dd>' + esc(hoursSummary()).replace(' · ', ', ') + '</dd></div>' +
    '<div><dt>Call</dt><dd>' + phone + '</dd></div></dl></section></div>';
}

// Google Maps embed for the bakery's address, kept in sync with the business details.
function mapFrame() {
  const query = encodeURIComponent('B’anne Bakery, ' + shop.street + ', ' + shop.city);
  return '<div class="home-map"><a class="home-map-fallback" href="' + esc(shop.maps) + '">Open in Google Maps ' + arrow + '</a>' +
    '<iframe src="https://www.google.com/maps?q=' + query + '&amp;z=16&amp;output=embed" title="Map of B’anne Bakery on Jackson Street" ' +
    'referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>';
}

function stepPhoto(direction) {
  const photos = heroPhotos();
  const target = (wantedPhoto + direction + photos.length) % photos.length;
  showPhoto(target);
  return target;
}

function hookHero() {
  const hero = main.querySelector('.home-hero');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches) heroPaused = true;
  const tick = () => {
    clearInterval(heroTimer);
    if (heroPaused || heroPhotos().length < 2) return;
    heroTimer = setInterval(() => { if (page === 'home' && !document.hidden) stepPhoto(1); else clearInterval(heroTimer); }, 6000);
  };
  hero.classList.toggle('is-paused', heroPaused);
  tick();
  // The photo drifts a little against the pointer, so the card seems to float over it.
  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || still.matches) return;
    const box = hero.getBoundingClientRect();
    hero.style.setProperty('--drift-x', (((event.clientX - box.left) / box.width - .5) * -22).toFixed(1) + 'px');
    hero.style.setProperty('--drift-y', (((event.clientY - box.top) / box.height - .5) * -14).toFixed(1) + 'px');
  });
  hero.addEventListener('pointerleave', () => { hero.style.removeProperty('--drift-x'); hero.style.removeProperty('--drift-y'); });
  let start;
  hero.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && !event.target.closest('a, button, .hero-card')) start = event.clientX;
  });
  hero.addEventListener('pointercancel', () => { start = undefined; });
  hero.addEventListener('pointerup', (event) => {
    if (!event.isPrimary || start === undefined) return;
    const distance = event.clientX - start;
    if (Math.abs(distance) > 40) { stepPhoto(distance < 0 ? 1 : -1); tick(); }
    start = undefined;
  });
}

function itemRow(item, editable = true) {
  const quantity = cart.get(item.id) || 0;
  const unavailable = item.soldOut || item.cents === null;
  const controls = unavailable ? '<span class="muted">' + (item.soldOut ? 'Sold out' : '') + '</span>' :
    draft ? '' : editable ? '<div class="quantity"><button type="button" data-quantity="' + item.id + ':minus" aria-label="Remove one ' +
    esc(item.name) + '"' + (quantity ? '' : ' disabled') + '>−</button><output aria-label="Quantity">' + quantity +
    '</output><button type="button" data-quantity="' + item.id + ':plus" aria-label="Add one ' + esc(item.name) + '"' +
    (quantity < 20 ? '' : ' disabled') + '>+</button></div>' :
    '<button type="button" class="add-button" data-quantity="' + item.id + ':plus" aria-label="Add ' + esc(item.name) + '">Add' +
    (quantity ? ' · ' + quantity : '') + '</button>';
  return '<div class="item-row" data-item="' + item.id + '"><div class="item-photo' + (item.photo ? '' : ' no-photo') + '">' +
    (itemPhoto(item) || '<span>Photo coming soon</span>') + '</div><div class="item-name"><strong>' + esc(item.name) +
    '</strong><span>' + money(item.cents) + '</span></div>' + controls + '</div>';
}

// The menu page is one printed card, edited from the dashboard. No photos.
const spiral = (() => {
  let d = 'M50 50';
  for (let t = 0; t <= 6.5 * Math.PI * 2; t += .15) d += 'L' + (50 + 1.15 * t * Math.cos(t)).toFixed(2) + ' ' + (50 + 1.15 * t * Math.sin(t)).toFixed(2);
  return '<svg class="card-spiral" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
})();

// Live menu: open now (sold-out items are coming off as they run out) or closed, with when it opens next.
function hoursOn(date) {
  if (Object.hasOwn(content.exceptions, date)) return content.exceptions[date];
  return content.hours[new Date(date + 'T12:00:00Z').getUTCDay()] || null;
}

function liveStatus(now = new Date()) {
  const clock = localClock(now);
  const today = hoursOn(clock.date);
  const updated = content.menuUpdated ? '<span class="menu-live-updated">Updated ' + esc(updatedLabel(content.menuUpdated, clock.date)) + '</span>' : '';
  if (today && clock.time >= today[0] && clock.time < today[1]) {
    return '<span class="menu-live-dot is-open" aria-hidden="true"></span><span><strong>Live menu</strong>, open until ' + timeLabel(today[1]) + ' today.</span>' + updated;
  }
  let next = '';
  for (let offset = 0; offset < 21 && !next; offset += 1) {
    const day = new Date(Date.parse(clock.date + 'T12:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
    const span = hoursOn(day);
    if (!span || (offset === 0 && clock.time >= span[0])) continue;
    const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : inUtc(day, offset < 7 ? { weekday: 'long' } : { weekday: 'long', month: 'short', day: 'numeric' });
    next = ' Opens ' + when + ' at ' + timeLabel(span[0]) + '.';
  }
  return '<span class="menu-live-dot" aria-hidden="true"></span><span><strong>Closed now.</strong>' + next + '</span>' + updated;
}

function updatedLabel(stamp, today) {
  const at = new Date(stamp);
  if (Number.isNaN(at.getTime())) return '';
  const day = localClock(at).date;
  const time = timeLabel(localClock(at).time);
  const yesterday = new Date(Date.parse(today + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
  return day === today ? 'today at ' + time : day === yesterday ? 'yesterday at ' + time : inUtc(day, { month: 'short', day: 'numeric' });
}

// The page is built ahead of time, so the status is worked out again on arrival and every half minute after.
function refreshLive() {
  const line = page === 'menu' && main?.querySelector('.menu-live');
  if (!line) return;
  const next = liveStatus();
  if (line.innerHTML !== next) line.innerHTML = next;
}
if (browser) setInterval(refreshLive, 30000);

function menuLine(item) {
  const note = item.note;
  return '<li class="line' + (note ? ' has-note' : '') + '" data-item="' + item.row + '"><span class="line-name">' + esc(item.name) + '</span><span class="line-dots" aria-hidden="true"></span>' +
    '<span class="line-price">' + (item.cents === null ? 'Ask' : money(item.cents)) + '</span>' +
    (note ? '<span class="line-note">' + esc(note) + '</span>' : '') + '</li>';
}

function menu() {
  // Sold-out items come off the menu for the day; a section with nothing left is hidden too.
  const sections = content.menu.map((section, index) => ({ ...section, anchor: 'menu-' + index,
    items: section.items.map((item, row) => ({ ...item, row })).filter((item) => !item.soldOut) })).filter((section) => section.items.length);
  return '<div class="menu-page"><div class="menu-card"><header class="card-head"><div><h1>Menu</h1><p>Baked at ' + esc(shop.street.split(',')[0]) + ', Japantown. ' + esc(hoursSummary().replace(' · ', ', ')) + '.</p>' +
    '<p class="menu-live" aria-live="polite">' + liveStatus() + '</p></div>' +
    '<img class="card-logo" src="' + asset('/assets/logo.svg') + '" alt="B’anne Japantown" width="215" height="74"></header>' +
    '<nav class="card-jump" aria-label="Menu sections">' + sections.filter((section) => section.jump).map((section) =>
      '<a href="#' + section.anchor + '" data-jump="' + section.anchor.slice(5) + '">' + esc(section.jump) + '</a>').join('') + '</nav>' +
    '<div class="card-columns">' + sections.map((section) => '<section class="card-section" id="' + section.anchor + '"><h2>' + esc(section.title) + '</h2>' +
        (section.note ? '<p class="card-note">' + esc(section.note) + '</p>' : '') + '<ul>' + section.items.map(menuLine).join('') + '</ul></section>').join('') + '</div>' +
    '<footer class="card-foot"><div>' + orderLink('Order for pickup') + '</div><p>' + esc(content.menuNote) + ' Printed menus: ' +
    [['Bread', 'Banne-Bread-Menu_82626'], ['Pastries', 'Banne-Pastries-Menu-_72926'], ['Lunch', 'Banne-Sandwich-Menu_81926'], ['Drinks', 'Banne-Menu_Drinks']]
      .map(([label, file]) => '<a href="https://www.bannebakery.com/wp-content/uploads/' + file + '.pdf">' + label + '</a>').join(', ') + '.</p></footer>' +
    spiral + '</div></div>';
}

function hookMenu() {
  const card = main.querySelector('.menu-card');
  if (!card) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (id) => {
    const target = card.querySelector('#menu-' + id);
    if (!target) return;
    target.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    target.classList.remove('is-flash'); void target.offsetWidth; target.classList.add('is-flash');
  };
  card.querySelector('.card-jump').addEventListener('click', (event) => {
    const link = event.target.closest('[data-jump]');
    if (!link) return;
    event.preventDefault();
    go(link.dataset.jump);
    history.replaceState(history.state, '', url('/menu', 'group=' + link.dataset.jump));
  });
  const wanted = new URLSearchParams(location.search).get('group');
  if (wanted) requestAnimationFrame(() => go(wanted));
}

function filterMenu() {
  hookMenu();
}

function visit() {
  const clock = localClock();
  const special = Object.entries(content.exceptions).filter(([date]) => date >= clock.date).sort(([a], [b]) => a.localeCompare(b));
  return '<div class="page-width subpage visit-page"><header class="page-heading"><h1>' + esc(content.visitTitle) + '</h1>' +
    (content.visitIntro ? '<p>' + esc(content.visitIntro) + '</p>' : '') + '</header>' +
    '<div class="visit-grid"><div class="visit-details">' +
    '<div class="visit-block"><h2>Find us</h2><p>' + address + '</p><p>' + phone + (shop.email ? '<br>' + emailLink() : '') + '<br><a href="' + esc(shop.instagram) + '">Instagram ' + arrow + '</a></p>' +
    '<a class="button" href="' + esc(shop.maps) + '">Get directions ' + arrow + '</a></div>' +
    '<div class="visit-block"><h2>Hours</h2>' + schedule(weekdays.map((index) => [dayNames[index], content.hours[index]])) + '</div>' +
    (special.length ? '<div class="visit-block"><h2>Special hours</h2>' +
      schedule(special.map(([date, hours]) => [dateLabel(date), hours])) + '</div>' : '') +
    '</div><figure class="visit-photo">' + image(content.visitPhoto, 'width="1000" height="780" loading="lazy"') +
    (content.visitCaption ? '<figcaption>' + esc(content.visitCaption) + '</figcaption>' : '') + '</figure></div></div>';
}

function schedule(entries) {
  return '<dl class="schedule">' + entries.map(([label, time]) => '<div' + (time ? '' : ' class="is-shut"') + '><dt>' + esc(label) + '</dt><dd>' +
    (time ? time.map(timeLabel).join(' to ') : 'Closed') + '</dd></div>').join('') + '</dl>';
}

function selection() {
  return [...cart].map(([id, quantity]) => ({ item: content.items.find((entry) => entry.id === id), quantity }))
    .filter(({ item }) => item);
}

function bag() {
  const chosen = selection();
  const available = chosen.filter(({ item }) => !item.soldOut && item.cents !== null);
  const total = available.reduce((sum, { item, quantity }) => sum + item.cents * quantity, 0);
  return (chosen.length ? '<ul class="bag-list">' + chosen.map(({ item, quantity }) =>
    '<li><span>' + quantity + ' × ' + esc(item.name) + '</span><span>' +
    (item.soldOut || item.cents === null ? '<button type="button" class="link-button" data-remove="' + item.id + '">Remove unavailable item</button>' :
    money(item.cents * quantity)) + '</span></li>').join('') + '</ul>' : '<p class="muted">Your bag is empty.</p>') +
    '<div class="subtotal"><span>Subtotal</span><strong>' + money(total) + '</strong></div>';
}

function orderNotice() {
  return mode === 'pending' ? '' : mode === 'offline' && !draft ? helpLink() :
    '<p class="checkout-explainer">' + (draft ? 'Checkout is disabled while previewing a draft.' : mode === 'demo' ?
    'Demo checkout. Use sample details. Your order stays in the demo and the bakery receives no email.' : 'Pay when you pick up at 224 Jackson Street.') + '</p>';
}

function order() {
  const dates = pickupDates(content);
  return '<div class="page-width subpage"><header class="page-heading"><h1>Order for pickup.</h1><p>Choose your items, reserve a time, and pay at the bakery.</p></header>' +
    '<div class="order-grid"><section class="order-items" aria-label="Choose items">' +
    '<div class="mobile-review" id="mobile-review"' + (count() && !draft ? '' : ' hidden') +
    '><a class="button" href="#checkout">Review pickup (' + count() + ') ' + arrow + '</a></div>' +
    groups.map((group, index) => '<details class="order-group"' + ((!count() && !index) || content.items.some((item) => item.group === group.id && cart.has(item.id)) ? ' open' : '') +
      '><summary><span>' + esc(group.name) + '</span><span class="details-marker" aria-hidden="true"></span></summary><div>' +
      content.items.filter((item) => item.group === group.id).map((item) => itemRow(item)).join('') + '</div></details>').join('') +
    '</section><section id="checkout" class="checkout" aria-labelledby="checkout-title"><h2 id="checkout-title">Your pickup</h2><div id="order-notice">' + orderNotice() + '</div>' +
    '<div id="bag">' + bag() + '</div><form id="checkout-form"><div class="form-pair"><label>Pickup date<select required name="date">' +
    '<option value="">Choose date</option>' + dates.map((date) => '<option value="' + date + '">' + dateLabel(date) + '</option>').join('') +
    '</select></label><label>Pickup time<select required name="time" disabled><option value="">Choose time</option></select></label></div>' +
    '<p class="field-hint">Times are local to San Jose.</p>' + (portable && !draft ? '<button type="button" class="link-button sample-details" data-fill-sample>Use sample details</button>' : '') + '<label>Name<input name="name" autocomplete="name" required maxlength="90"></label>' +
    '<label>Phone<input name="phone" type="tel" autocomplete="tel" required maxlength="24"></label>' +
    '<label>Notes <span class="muted">(optional)</span><textarea name="notes" rows="2" maxlength="500"></textarea></label>' +
    '<p id="checkout-status" class="form-status" role="status"></p><button type="submit" class="button order-submit"' +
    (draft || ['offline', 'pending'].includes(mode) || !dates.length ? ' disabled' : '') + '>' + (mode === 'demo' ? 'Place demo order' : 'Place pickup order') + '</button>' +
    '</form></section></div></div>';
}

function updateCart(id, operation, source) {
  const item = content.items.find((entry) => entry.id === id);
  if (!item || draft) return;
  const old = cart.get(id) || 0;
  if (operation === 'plus' && (count() >= 60 || (old === 0 && cart.size >= 35))) {
    document.querySelector('#announcement').textContent = 'Your bag has reached the online order limit.';
    return;
  }
  const quantity = operation === 'clear' ? 0 : Math.max(0, Math.min(20, old + (operation === 'plus' ? 1 : -1)));
  if (quantity) cart.set(id, quantity);
  else cart.delete(id);
  persistCart();
  if (page === 'order' && operation === 'clear') main.querySelector('#checkout-title').setAttribute('tabindex', '-1');
  const counter = document.querySelector('.cart-count');
  counter.textContent = count();
  counter.hidden = !count();
  main.querySelectorAll('.hero-add').forEach((add) => {
    if (add.dataset.quantity.split(':')[0] === id) add.textContent = quantity ? 'Added · ' + quantity : 'Add';
  });
  const row = main.querySelector('[data-item="' + id + '"]');
  if (row && source?.matches('[data-quantity]') && !source.classList.contains('hero-add')) {
    row.outerHTML = itemRow(item, page === 'order');
    const controls = [...main.querySelectorAll('[data-item="' + id + '"] button:not(:disabled)')];
    (controls.find((button) => button.dataset.quantity === source.dataset.quantity) || controls[0])?.focus();
  }
  const bagArea = main.querySelector('#bag');
  if (bagArea) bagArea.innerHTML = bag();
  if (operation === 'clear') main.querySelector('#checkout-title')?.focus();
  const review = main.querySelector('#mobile-review');
  if (review) {
    review.hidden = !count();
    review.querySelector('a').innerHTML = 'Review pickup (' + count() + ') ' + arrow;
  }
  const menuBag = main.querySelector('#menu-bag');
  if (menuBag) {
    menuBag.hidden = !count();
    menuBag.innerHTML = orderLink('View bag (' + count() + ')');
  }
  document.querySelector('#announcement').textContent = item.name + ': ' + quantity + ' in your bag.';
}

function hookCheckout() {
  const form = main.querySelector('#checkout-form');
  if (!form) return;
  let lastInput = '';
  form.elements.date.addEventListener('change', () => {
    const slots = slotsFor(content, form.elements.date.value);
    form.elements.time.innerHTML = '<option value="">Choose time</option>' +
      slots.map((time) => '<option value="' + time + '">' + timeLabel(time) + '</option>').join('');
    form.elements.time.disabled = !slots.length;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (draft || ['offline', 'pending'].includes(mode)) return;
    const status = form.querySelector('#checkout-status');
    const submit = form.querySelector('button[type=submit]');
    if (!cart.size) { status.textContent = 'Choose at least one item first.'; return; }
    const details = { ...Object.fromEntries(new FormData(form)), lines: [...cart].map(([id, quantity]) => ({ id, quantity })) };
    const hash = JSON.stringify(details);
    if (lastInput && lastInput !== hash) token = newToken();
    lastInput = hash;
    submit.disabled = true;
    status.textContent = 'Saving your order…';
    try {
      const receipt = await request('order', { ...details, token });
      for (const { id, quantity } of details.lines) {
        const remaining = (cart.get(id) || 0) - quantity;
        if (remaining > 0) cart.set(id, remaining);
        else cart.delete(id);
      }
      persistCart();
      if (!form.isConnected) {
        document.querySelector('#header').innerHTML = headerMarkup();
        document.querySelector('#announcement').textContent = 'Order ' + receipt.reference + ' received.';
        return;
      }
      document.querySelector('#header').innerHTML = headerMarkup();
      main.innerHTML = '<section class="page-width receipt"><p class="location">' + (receipt.demo ? 'Demo order' : 'Pickup order') +
      ' ' + esc(receipt.reference) + '</p><h1 tabindex="-1">' + (receipt.demo ? 'Demo order saved.' : 'Order received.') + '</h1><p>' +
      dateLabel(receipt.date) + ' at ' + timeLabel(receipt.time) + ' Pacific<br>' + address +
      '</p><ul class="bag-list">' + receipt.items.map((item) => '<li><span>' + item.quantity + ' × ' + esc(item.name) +
      '</span><span>' + money(item.quantity * item.cents) + '</span></li>').join('') + '</ul><p>Subtotal ' + money(receipt.subtotal) +
      ' · Pay at pickup</p>' + (receipt.notification === 'pending' ? '<p class="notice">Your order is saved. Call ' + phone +
      ' to confirm your pickup time.</p>' : '') + '<a class="button" href="' + url('/visit') + '">Pickup directions ' + arrow + '</a></section>';
      main.querySelector('h1').focus();
      window.scrollTo(0, 0);
    } catch (error) {
      if (!form.isConnected) return;
      status.textContent = error.message;
      submit.disabled = false;
      if (error.status === 409) {
        const latest = await request('content').catch(() => null);
        if (latest) content = latest.content;
        status.textContent += ' Reload this page to see the latest menu.';
      }
    }
  });
}

function ownerLanding() {
  return '<div class="page-width subpage owner-page"><header class="page-heading"><h1>Bakery owner</h1></header>' +
    '<div class="owner-login"><p>Sign in to edit the site or review orders.</p></div></div>';
}

const render = { home, menu, order, visit, story: storyPage, events: eventsPage, 'order-status': statusPage, owner: ownerLanding, '404': () =>
  '<section class="page-width subpage error-page"><h1>This page is off the menu.</h1><p>Find the bakery, browse the menu, or start a pickup order.</p>' +
  '<a class="button" href="' + url('/') + '">Back to B’anne ' + arrow + '</a></section>' };

export function renderStatic(destination) {
  page = destination;
  return { title: pages[page], header: headerMarkup(), main: render[page](), footer: footerMarkup() };
}

function connectPage() {
  if (page === 'home') { hookHero(); hookReels(); }
  if (page === 'order') hookCheckout();
  if (page === 'menu') { hookMenu(); refreshLive(); }
  if (page === 'events' || page === 'order-status') hookCodeForms();
  if (page === 'order-status' && contentReady) loadOrder();
}

function drawPage() {
  photoRevision += 1;
  document.body.dataset.page = page;
  document.title = pages[page];
  document.querySelector('#header').innerHTML = headerMarkup();
  document.querySelector('#footer').innerHTML = footerMarkup();
  main.innerHTML = render[page]();
  connectPage();
}

function routeFor(address) {
  if (address.origin !== location.origin || address.protocol !== location.protocol) return null;
  if (portable && address.pathname !== location.pathname) return null;
  const path = address.pathname.replace(/\/$/, '') || '/';
  const destination = portable ? address.searchParams.get('page') || 'home' : publicPaths.get(path);
  return destination && ['home', 'menu', 'order', 'visit', 'story', 'events', 'order-status'].includes(destination) &&
    (address.searchParams.get('draft') === '1') === draft ? destination : null;
}

const routeKey = (address) => address.pathname + address.search;

function wireNavigation() {
  history.scrollRestoration = 'manual';
  let current = routeKey(location);
  let nextEntry = 0;
  let entryId = ++nextEntry;
  const positions = new Map();
  history.replaceState({ bakeryEntry: entryId }, '');

  function go(address, destination, position, restore) {
    const menuFilter = page === 'menu' && destination === 'menu';
    const resetHero = destination === 'home' && destination !== page;
    if (resetHero) activePhoto = wantedPhoto = 0;
    page = destination;
    params = address.searchParams;
    current = routeKey(address);
    if (menuFilter) { filterMenu(); window.scrollTo(0, position); return; }
    const swap = () => {
      drawPage();
      if (previewing) window.parent.postMessage({ type: 'banne-preview-page', page }, location.origin);
      if (!restore && !previewing) main.focus({ preventScroll: true }); // the preview never takes focus from the editor
      window.scrollTo(0, position);
    };
    // A soft crossfade between pages where the browser supports it.
    if (!previewing && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(swap);
    else swap();
  }

  navigateTo = (address) => {
    const destination = routeFor(address);
    if (!destination || routeKey(address) === current) return false;
    positions.set(entryId, scrollY);
    entryId = ++nextEntry;
    history.pushState({ bakeryEntry: entryId }, '', address);
    go(address, destination, 0, false);
    return true;
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target.closest('a[href]');
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const address = new URL(link.href);
    const destination = routeFor(address);
    if (!destination || address.hash) return;
    event.preventDefault();
    if (routeKey(address) === current) return;
    positions.set(entryId, scrollY);
    entryId = ++nextEntry;
    history.pushState({ bakeryEntry: entryId }, '', address);
    go(address, destination, page === 'menu' && destination === 'menu' ? scrollY : 0, false);
  });

  window.addEventListener('popstate', (event) => {
    const address = new URL(location.href);
    const destination = routeFor(address);
    if (!destination || routeKey(address) === current) return;
    positions.set(entryId, scrollY);
    entryId = event.state?.bakeryEntry ?? ++nextEntry;
    go(address, destination, positions.get(entryId) ?? 0, true);
  });
}

function reconcileCheckout(changed) {
  const form = main.querySelector('#checkout-form');
  if (!form) return;
  if (changed) {
    const previous = Object.fromEntries(new FormData(form));
    const opened = [...main.querySelectorAll('.order-group')].map((group) => group.open);
    const active = document.activeElement?.name;
    drawPage();
    const replacement = main.querySelector('#checkout-form');
    for (const key of ['date', 'name', 'phone', 'notes']) replacement.elements[key].value = previous[key] || '';
    replacement.elements.date.dispatchEvent(new Event('change'));
    replacement.elements.time.value = previous.time || '';
    main.querySelectorAll('.order-group').forEach((group, index) => { group.open = opened[index]; });
    if (active) replacement.elements[active]?.focus({ preventScroll: true });
    return;
  }
  const submit = form.querySelector('button[type=submit]');
  submit.disabled = draft || ['offline', 'pending'].includes(mode) || form.elements.date.options.length < 2;
  submit.textContent = mode === 'demo' ? 'Place demo order' : 'Place pickup order';
  main.querySelector('#order-notice').innerHTML = orderNotice();
}

// Compares content regardless of key order, so saved content that matches the page doesn't trigger a redraw.
function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
  return JSON.stringify(value);
}

async function refreshContent() {
  let result;
  try {
    result = await request('content' + (draft ? '?draft=1' : ''));
  } catch (error) {
    if (draft) {
      main.innerHTML = '<section class="page-width subpage"><h1>Draft preview unavailable.</h1><p>' + esc(error.message) +
        '</p><a class="button" href="' + url('/owner') + '">Owner sign-in</a></section>';
      return;
    }
    result = { mode: 'offline', content };
  }
  mode = result.mode;
  editorMode = result.editor || '';
  let incoming = result.content;
  // Demo mode: changes published from the editor live in this browser and show here.
  if (result.editor === 'browser') {
    const local = readPublished();
    if (local) incoming = { ...incoming, ...(await resolveMedia(local)) };
  }
  const changed = stable(content) !== stable({ ...seed, ...incoming });
  content = { ...seed, ...incoming };
  applyBusiness();
  contentReady = true;
  if (page === 'order') reconcileCheckout(changed);
  else if (changed) {
    activePhoto = wantedPhoto = 0;
    drawPage();
  }
  if (page === 'order-status') loadOrder();
}

function start() {
  if (portable || draft || cart.size || page === 'order' || page === 'order-status') drawPage();
  else connectPage();
  if (page === 'owner') {
    mountOwner(main, { request, url, esc, asset, portable });
    return;
  }
  wireNavigation();
  main.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-fill-sample')) {
      const form = button.form;
      form.elements.name.value = 'Demo Pickup';
      form.elements.phone.value = '4085550190';
      if (!form.elements.date.value && form.elements.date.options.length > 1) {
        form.elements.date.selectedIndex = 1;
        form.elements.date.dispatchEvent(new Event('change'));
      }
      if (!form.elements.time.value && form.elements.time.options.length > 1) form.elements.time.selectedIndex = 1;
    }
    if (button.dataset.slide !== undefined) showPhoto(Number(button.dataset.slide));
    if (button.dataset.quantity) updateCart(...button.dataset.quantity.split(':'), button);
    if (button.dataset.remove) updateCart(button.dataset.remove, 'clear', button);
  });
  if (previewing) return startPreview();
  window.addEventListener('pageshow', (event) => { if (event.persisted) refreshContent(); });
  refreshContent();
}

// Preview pane: the editor sends its unpublished content; the page redraws in place and keeps its scroll position.
function startPreview() {
  document.documentElement.classList.add('is-preview');
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const address = new URL(link.href);
    if (address.origin !== location.origin) link.target = '_blank';
    else if (!routeFor(address) && !address.hash) event.preventDefault();
  }, true);
  window.addEventListener('message', async (event) => {
    if (event.origin !== location.origin || event.source !== window.parent || !event.data) return;
    if (event.data.type === 'banne-preview-content') {
      const next = { ...seed, ...(await resolveMedia(event.data.content)) };
      if (stable(next) === stable(content)) return;
      content = next;
      applyBusiness();
      redrawInPlace();
      markFocus(false);
    }
    if (event.data.type === 'banne-preview-focus') focusPreview(event.data.path, event.data.tab);
    if (event.data.type === 'banne-preview-go' && navigateTo) {
      const address = new URL(event.data.path, location.origin);
      if (!navigateTo(address)) window.scrollTo(0, 0);
    }
  });
  window.parent.postMessage({ type: 'banne-preview-ready', page }, location.origin);
}

// While a field is being edited, the matching part of the page is scrolled into view and outlined.
let focusedPath = null;
let focusedTab = '';

function previewTarget(path, tab) {
  const [head, first, second, third] = path.split('.');
  const one = (selector) => () => main.querySelector(selector);
  const nth = (selector, index) => () => main.querySelectorAll(selector)[Number(index)] || null;
  if (head === 'title' || head === 'intro') return ['home', one('.hero-card')];
  if (head === 'photos') return ['home', one('.home-hero'), () => showPhoto(Number(first))];
  if (head === 'reelsTitle') return ['home', one('.reels-head')];
  if (head === 'reels') return ['home', first === undefined ? one('.reels') : nth('.reel', first)];
  if (head === 'split') return ['home', one('.split')];
  if (head === 'visitTitle') return tab === 'visit' ? ['visit', one('.page-heading')] : ['home', one('.home-visit-lead')];
  if (head === 'menu') {
    // A sold-out item isn't on the page, so its section is outlined instead.
    const section = () => main.querySelector('#menu-' + Number(first)) || main.querySelector('.card-columns');
    if (second === 'items' && third !== undefined) return ['menu', () => main.querySelector('#menu-' + Number(first) + ' [data-item="' + Number(third) + '"]') || section()];
    return ['menu', first === undefined ? one('.card-columns') : section];
  }
  if (head === 'menuNote') return ['menu', one('.card-foot')];
  if (head === 'story') {
    if (first === 'topPhoto') return ['story', one('.story-wide')];
    if (first === 'endPhotos') return ['story', one('.story-pair')];
    if (first === 'sections') return ['story', second === undefined ? one('.story-page') : nth('.story-page > .story-text, .story-page > .story-split', second)];
    return ['story', one('.story-head')];
  }
  if (head === 'hours') return ['visit', nth('.visit-details > .visit-block', 1)];
  if (head === 'exceptions') return ['visit', () => main.querySelectorAll('.visit-details > .visit-block')[2] || main.querySelectorAll('.visit-details > .visit-block')[1]];
  if (head === 'visitIntro') return ['visit', one('.page-heading')];
  if (head === 'visitPhoto' || head === 'visitCaption') return ['visit', one('.visit-photo')];
  if (head === 'business') return ['visit', nth('.visit-details > .visit-block', 0)];
  if (head === 'eventsTitle' || head === 'eventsIntro') return ['events', one('.events-page .page-heading')];
  if (head === 'events') return ['events', first === undefined ? one('.events-list') : () => main.querySelector('[data-event="' + Number(first) + '"]') || main.querySelector('.events-list')];
  if (head === 'catering') return ['events', first === 'photo' ? one('.events-photo') : one('.catering')];
  if (head === 'orders') {
    const entry = content.orders?.[Number(first)];
    if (!entry) return ['events', one('.catering')];
    const part = second === 'status' ? one('.status-track') : second === 'note' ? one('.status-note') :
      second === 'items' ? (third !== undefined ? nth('.status-items li', third) : one('.status-items')) : one('.status-head');
    return ['order-status', part, null, '/order-status?code=' + entry.code];
  }
  return null;
}

function focusPreview(path, tab) {
  focusedPath = path;
  focusedTab = tab;
  if (!path) return markFocus(false);
  const target = previewTarget(path, tab);
  if (!target) return markFocus(false);
  const wanted = target[3] || publicPath(target[0]);
  if ((target[0] !== page || (target[3] && location.pathname + location.search !== target[3])) && navigateTo) navigateTo(new URL(wanted, location.origin));
  target[2]?.();
  markFocus(true);
}

const publicPath = (name) => [...publicPaths].find(([, value]) => value === name)?.[0] || '/';

function markFocus(scroll) {
  document.querySelectorAll('.preview-focus').forEach((element) => element.classList.remove('preview-focus'));
  const target = focusedPath && previewTarget(focusedPath, focusedTab);
  if (!target || target[0] !== page) return;
  const element = target[1]();
  if (!element) return;
  element.classList.add('preview-focus');
  if (scroll) {
    const tall = element.getBoundingClientRect().height > innerHeight * .7;
    element.scrollIntoView({ block: tall ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

function redrawInPlace() {
  const position = scrollY;
  // Keep the Google Map loaded across redraws where the browser can move it without reloading.
  const map = main.querySelector('.home-map iframe');
  const keep = map && typeof document.body.moveBefore === 'function' ? map : null;
  if (keep) { keep.hidden = true; document.body.moveBefore(keep, null); }
  drawPage();
  if (keep) {
    const fresh = main.querySelector('.home-map iframe');
    if (fresh && fresh.getAttribute('src') === keep.getAttribute('src')) { fresh.parentNode.moveBefore(keep, fresh); fresh.remove(); keep.hidden = false; }
    else keep.remove();
  }
  window.scrollTo(0, position);
}

if (browser) start();
