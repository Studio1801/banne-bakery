import { groups, seed, shop } from './seed.js';
import { dateLabel, dayNames, localClock, money, pickupDates, slotsFor, timeLabel, weekdays } from './rules.js';
import { mountOwner } from './owner.js';

const browser = typeof window !== 'undefined';
const portable = browser && Boolean(window.banneDemoRequest);
const pages = { home: 'B’anne Bakery | Japantown, San Jose', menu: 'Menu | B’anne Bakery',
  order: 'Pickup Order | B’anne Bakery', visit: 'Visit | B’anne Bakery', story: 'Our story | B’anne Bakery', owner: 'Owner | B’anne Bakery',
  '404': 'Page not found | B’anne Bakery' };
const publicPaths = new Map([['/', 'home'], ['/menu', 'menu'], ['/order', 'order'], ['/visit', 'visit'], ['/story', 'story']]);
let params = new URLSearchParams(browser ? location.search : '');
let page = browser ? (portable ? params.get('page') || 'home' : document.body.dataset.page) : 'home';
if (!Object.hasOwn(pages, page)) page = '404';
const draft = browser && params.get('draft') === '1' && page !== 'owner';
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

const asset = (path) => portable ? window.banneDemoAsset(path) : path;

function image(photo, attrs = '') {
  if (!photo) return '';
  return '<img src="' + esc(asset(photo.src)) + '" alt="' + esc(photo.alt) + '" ' + attrs + '>';
}

const logo = '<img src="' + asset('/assets/logo.svg') + '" alt="B’anne Bakery" width="215" height="74">';
const footerLogo = '<img src="' + asset('/assets/logo-footer.svg') + '" alt="B’anne Bakery" width="215" height="74">';
const count = () => [...cart.values()].reduce((n, quantity) => n + quantity, 0);
// Ordering happens on B’anne’s existing SpotOn storefront.
const orderUrl = shop.currentOrder;
const orderLink = (label = 'Order pickup') => '<a class="button" href="' + orderUrl + '">' + label + arrow + '</a>';
const phone = '<a href="tel:' + shop.tel + '">' + shop.phone + '</a>';
const address = esc(shop.street) + '<br>' + esc(shop.city);

function headerMarkup() {
  const presentation = portable ? '<div class="presentation-banner">Presentation demo <span>Sample orders and edits stay in this browser.</span></div>' : '';
  return presentation + (draft ? '<div class="draft-banner">Owner draft <a href="' + url('/owner') + '">Back to editor ' + arrow + '</a></div>' : '') +
    '<header class="masthead"><div class="page-width nav"><a class="brand" href="' + url('/') + '">' + logo +
    '</a><nav aria-label="Main navigation">' +
    [['/menu', 'Menu', 'menu'], ['/story', 'Story', 'story'], ['/visit', 'Visit', 'visit']].map(([href, label, id]) =>
      '<a class="nav-link" href="' + (href.startsWith('/#') ? url('/') + href.slice(1) : url(href)) + '"' + (id && page === id ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') +
    '<a class="button nav-order" href="' + orderUrl + '">Order' + arrow + '<span class="cart-count" hidden>0</span></a></nav></div></header>';
}

function footerMarkup() {
  return '<footer class="site-footer"><div class="page-width footer-top">' +
    '<a href="' + url('/') + '" class="footer-logo">' + footerLogo + '</a><p>' + address + '</p><p>' + esc(hoursSummary()) + '<br>' + phone +
    '</p><a href="' + shop.instagram + '">Instagram ' + arrow + '</a></div><div class="page-width footer-end">' +
    '<span>© B’anne Bakery</span><div><a href="' + shop.privacy + '">Privacy</a> <a href="' + shop.terms +
    '">Terms</a> <a href="' + url('/owner') + '">Owner</a></div></div></footer>';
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
// Short clips from B’anne’s Instagram, muted. Items link to the menu when they are on it.
const reels = [
  { file: 'strawberry-matcha', title: 'Strawberry Matcha Latte', item: 'strawberry-matcha' },
  { file: 'pastries', title: 'Out of the oven' },
  { file: 'tarts-baguette', title: 'Fruit tarts and baguettes' },
  { file: 'chicken-pesto', title: 'Chicken Pesto', item: 'chicken-pesto' },
  { file: 'roast-beef', title: 'Roast beef sandwich' }
];

function reelSection() {
  return '<section class="reels" aria-labelledby="reels-title"><div class="reels-card"><header class="reels-head"><div><h2 id="reels-title">Made this morning on Jackson Street.</h2>' +
    '<p>Short clips from the kitchen, from our Instagram.</p></div><div class="reels-nav"><button type="button" data-reels="-1" aria-label="Previous videos">←</button>' +
    '<button type="button" data-reels="1" aria-label="Next videos">→</button></div></header><div class="reels-track" tabindex="0" aria-label="Bakery videos, scroll sideways for more">' +
    reels.map((reel) => {
      const product = reel.item && content.items.find(({ id }) => id === reel.item);
      const price = product ? (product.soldOut ? 'Sold out' : product.cents === null ? '' : money(product.cents)) : '';
      return '<figure class="reel"><div class="reel-frame"><video muted loop playsinline preload="none" poster="' + asset('/assets/video/' + reel.file + '.webp') +
        '" aria-label="Video: ' + esc(reel.title) + '"><source src="' + asset('/assets/video/' + reel.file + '.mp4') + '" type="video/mp4"></video>' +
        '<button type="button" class="reel-toggle" data-reel aria-pressed="false" aria-label="Play ' + esc(reel.title) + '"></button></div><figcaption class="line">' +
        '<span class="line-name">' + (product ? '<a href="' + url('/menu', 'group=' + product.group) + '">' + esc(reel.title) + '</a>' : esc(reel.title)) + '</span>' +
        (price ? '<span class="line-dots" aria-hidden="true"></span><span class="line-price">' + esc(price) + '</span>' : '') + '</figcaption></figure>';
    }).join('') + '</div><footer class="reels-foot"><a href="' + shop.instagram + '">Follow @banne.sj on Instagram ' + arrow + '</a></footer></div></section>';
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
  main.querySelectorAll('[data-reels]').forEach((button) => button.addEventListener('click', () => {
    const step = track.querySelector('.reel').offsetWidth + 16;
    track.scrollBy({ left: Number(button.dataset.reels) * step * 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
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

function storyPage() {
  return '<article class="story-page">' +
    '<header class="page-width story-head"><h1>Our story</h1><p class="story-lede">The aroma of baking bread. A wonderful slice of chocolate cake.</p>' +
    '<p>These are the experiences that take us back to memorable meals and close times with family. They’re also the inspiration for B’anne Japantown.</p></header>' +
    '<div class="story-wide">' + storyPhoto('/assets/story-edith.webp', 'Edith Pietkiewicz in the B’anne kitchen', '', 'width="1294" height="690"') + '</div>' +
    '<section class="page-width story-text"><h2>The baker</h2>' +
    '<p>B’anne Bakery is a woman-owned bakery in the heart of Japantown, San Jose, built from a love of great bread and the craft behind it. Founder Edith Pietkiewicz trained at the renowned San Francisco Baking Institute, where she developed a deep respect for traditional bread baking and the patience it requires.</p>' +
    '<p>Before opening the bakery, Edith spent years refining her craft through early mornings, apprenticeships, and countless hours in a test kitchen perfecting recipes.</p></section>' +
    '<section class="page-width story-split">' + storyPhoto('/assets/story-jackson.webp', 'Jackson Street in Japantown, decades ago, crowded with market stalls', 'Jackson Street, years ago. The Tsugaru Restaurant sign is on the right.', 'width="1400" height="1008"') +
    '<div><h2>The building</h2><p>Located at 224 Jackson Street, the bakery occupies the former Tsugaru Sushi Restaurant building, originally built in 1939 and previously owned by the Dobashi family. Over the decades, it has been home to a grocery store, a bank, a Japanese restaurant, and finally a bakery, each adding to its rich history.</p></div></section>' +
    '<section class="page-width story-split is-flipped"><div><h2>The travels</h2><p>Inspired by travels through Germany, Austria, France, and Switzerland, Edith and her husband, Steve, explored the heart of European baking culture. In Munich, Edith toured a bakery that milled its own flour and saw the full process, from wheat berries to beautifully baked loaves.</p>' +
    '<p>Visits to pastry shops like Ladurée and Pierre Hermé in Paris deepened her appreciation for the artistry and community that bakeries bring. Edith is bringing that same cafe culture and sense of community to San Jose through B’anne Bakery.</p></div>' +
    storyPhoto('/assets/story-travels.webp', 'A painted mill sign reading Kunstmühle Jakob Blum', 'From Edith and Steve’s travels in Europe.', 'width="724" height="768"') + '</section>' +
    '<section class="page-width story-text"><h2>Today</h2><p>Every item at B’anne Bakery is made with high-quality ingredients and care, from flaky pastries to naturally fermented sourdough breads. Inspired by European baking traditions, the bakery offers finely crafted baked goods in a warm, welcoming space for the community to gather and enjoy.</p></section>' +
    '<div class="page-width story-pair">' + storyPhoto('/assets/story-boules.webp', 'A pile of B’anne sourdough boules', '', 'width="1000" height="1000"') +
    storyPhoto('/assets/story-cheese-bread.webp', 'A torn loaf of B’anne cheese bread', '', 'width="1000" height="1000"') + '</div>' +
    '<div class="page-width story-end"><a class="button" href="' + url('/menu') + '">See the menu ' + arrow + '</a><a href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></div></article>';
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
    '<div class="hero-copy"><h1>' + esc(content.title).replaceAll('\n', ' ') + '</h1><p class="hero-intro">' + esc(content.intro) + '</p>' + orderLink() + '</div></div>' +
    '<div class="hero-bar"><div class="hero-dots" role="group" aria-label="Bakery photos"' + (photos.length < 2 ? ' hidden' : '') + '>' +
    photos.map((photo, index) => '<button type="button" data-slide="' + index + '" aria-label="Show photo ' + (index + 1) + ': ' + esc(photo.alt) +
      '" aria-pressed="' + (index === activePhoto) + '"' + (index === activePhoto && !heroPaused ? ' class="is-running"' : '') + '><i></i></button>').join('') +
    '<button type="button" class="hero-pause" data-hero-pause aria-pressed="' + heroPaused + '">' + (heroPaused ? 'Play' : 'Pause') + '</button></div>' +
    '<a class="hero-hours" href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></div></section>' +
    reelSection() +
    '<section class="page-width home-visit"><div><h2>' + esc(content.visitTitle) + '</h2><p>' + address + '</p>' + phone +
    '</div><a class="button" href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></section>';
}

function stepPhoto(direction) {
  const photos = heroPhotos();
  const target = (wantedPhoto + direction + photos.length) % photos.length;
  showPhoto(target);
  return target;
}

function hookHero() {
  const hero = main.querySelector('.home-hero');
  const controls = main.querySelector('.hero-dots');
  const pause = main.querySelector('[data-hero-pause]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches) heroPaused = true;
  const tick = () => {
    clearInterval(heroTimer);
    if (heroPaused || heroPhotos().length < 2) return;
    heroTimer = setInterval(() => { if (page === 'home' && !document.hidden) stepPhoto(1); else clearInterval(heroTimer); }, 6000);
  };
  const setPaused = (value) => {
    heroPaused = value;
    pause.setAttribute('aria-pressed', String(value));
    pause.textContent = value ? 'Play' : 'Pause';
    hero.classList.toggle('is-paused', value);
    main.querySelectorAll('[data-slide]').forEach((button) => button.classList.toggle('is-running', !value && Number(button.dataset.slide) === activePhoto));
    tick();
  };
  setPaused(heroPaused);
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-hero-pause')) return setPaused(!heroPaused);
    tick(); // the shared click handler below shows the photo
  });
  controls.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || !event.target.dataset.slide) return;
    event.preventDefault();
    const target = stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
    controls.querySelector('[data-slide="' + target + '"]')?.focus();
    tick();
  });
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

// The menu page is one printed card: their sections, their names, prices from SpotOn. No photos.
const coffee = ['small-coffee', 'large-coffee', 'espresso', 'americano', 'macchiato', 'cortado', 'cappuccino', 'latte', 'flat-white',
  'mocha', 'hazelnut-mocha', 'white-mocha', 'caramel-macchiato', 'small-au-lait', 'large-au-lait'];
const menuSections = [
  { id: 'bread', title: 'Breads', pick: (item) => item.group === 'bread' },
  { id: 'pastry', title: 'Pastries', pick: (item) => item.group === 'pastry' && !/tart|yuzu|galette|cookie/.test(item.id) },
  { title: 'Tarts', pick: (item) => item.group === 'pastry' && /tart|yuzu/.test(item.id) },
  { title: 'Galettes', pick: (item) => item.group === 'pastry' && /galette/.test(item.id) },
  { title: 'Cookies', pick: (item) => item.group === 'pastry' && /cookie/.test(item.id) },
  { id: 'lunch', title: 'Sandwiches', pick: (item) => item.group === 'lunch', note: 'On our own baguette and ciabatta.' },
  { id: 'drinks', title: 'Coffee', pick: (item) => coffee.includes(item.id) },
  { title: 'Not coffee', pick: (item) => item.group === 'drinks' && !coffee.includes(item.id) }
];
// Ingredients as printed on the sandwich menu.
const ingredients = {
  vegetarian: 'House baguette, brie, fig jam, baby arugula, balsamic vinegar, black pepper',
  'salami-swiss': 'House baguette, Euro butter, salami, Swiss cheese, pickles',
  prosciutto: 'House baguette, prosciutto, brie, herb butter, fig jam, baby arugula, black pepper',
  'ham-havarti': 'House baguette, ham, Havarti cheese, salted butter, tomato, romaine lettuce',
  'turkey-cheddar': 'House ciabatta, turkey, cheddar cheese, mayonnaise, shredded lettuce, tomato',
  'chicken-pesto': 'House ciabatta, house made pesto mayo, chicken, fresh mozzarella, tomato, arugula. Made to order and served warm.'
};
const spiral = (() => {
  let d = 'M50 50';
  for (let t = 0; t <= 6.5 * Math.PI * 2; t += .15) d += 'L' + (50 + 1.15 * t * Math.cos(t)).toFixed(2) + ' ' + (50 + 1.15 * t * Math.sin(t)).toFixed(2);
  return '<svg class="card-spiral" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
})();

function menuLine(item) {
  const note = ingredients[item.id];
  return '<li class="line' + (item.soldOut ? ' is-sold' : '') + (note ? ' has-note' : '') + '"><span class="line-name">' + esc(item.name) + '</span><span class="line-dots" aria-hidden="true"></span>' +
    '<span class="line-price">' + (item.soldOut ? 'Sold out' : item.cents === null ? 'Ask' : money(item.cents)) + '</span>' +
    (note ? '<span class="line-note">' + esc(note) + '</span>' : '') + '</li>';
}

function menu() {
  return '<div class="menu-page"><div class="menu-card"><header class="card-head"><div><h1>Menu</h1><p>Baked at 224 Jackson Street, Japantown. ' + esc(hoursSummary().replace(' · ', ', ')) + '.</p></div>' +
    '<img class="card-logo" src="' + asset('/assets/logo.svg') + '" alt="B’anne Japantown" width="215" height="74"></header>' +
    '<nav class="card-jump" aria-label="Menu sections">' + groups.map((group) => '<a href="#menu-' + group.id + '" data-jump="' + group.id + '">' +
      esc({ bread: 'Bread', pastry: 'Pastries', lunch: 'Sandwiches', drinks: 'Drinks' }[group.id]) + '</a>').join('') + '</nav>' +
    '<div class="card-columns">' + menuSections.map((section) => {
      const list = content.items.filter(section.pick);
      if (!list.length) return '';
      return '<section class="card-section"' + (section.id ? ' id="menu-' + section.id + '"' : '') + '><h2>' + section.title + '</h2>' +
        (section.note ? '<p class="card-note">' + section.note + '</p>' : '') + '<ul>' + list.map(menuLine).join('') + '</ul></section>';
    }).join('') + '</div>' +
    '<footer class="card-foot"><div>' + orderLink('Order for pickup') + '</div><p>Prices match our online ordering page and may change. Printed menus: ' +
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
  return '<div class="page-width subpage visit-page"><header class="page-heading"><h1>' + esc(content.visitTitle) + '</h1></header><div class="visit-grid">' +
    '<div class="visit-details"><h2>B’anne Bakery</h2><p>' + address + '</p><p>' + phone + '<br><a href="' + shop.instagram + '">Instagram ' + arrow +
    '</a></p><a class="button" href="' + shop.maps + '">Get directions ' + arrow + '</a></div>' +
    image(content.visitPhoto, 'width="1000" height="780"') + '</div><section class="visit-hours"><div><h2>Regular hours</h2>' +
    schedule(weekdays.map((index) => [dayNames[index], content.hours[index]])) + '</div>' +
    (special.length ? '<div><h2>Special hours</h2>' + schedule(special.map(([date, hours]) => [dateLabel(date), hours])) + '</div>' : '') + '</section></div>';
}

function schedule(entries) {
  return '<dl class="schedule">' + entries.map(([label, time]) => '<div><dt>' + esc(label) + '</dt><dd>' +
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

const render = { home, menu, order, visit, story: storyPage, owner: ownerLanding, '404': () =>
  '<section class="page-width subpage error-page"><h1>This page is off the menu.</h1><p>Find the bakery, browse the menu, or start a pickup order.</p>' +
  '<a class="button" href="' + url('/') + '">Back to B’anne ' + arrow + '</a></section>' };

export function renderStatic(destination) {
  page = destination;
  return { title: pages[page], header: headerMarkup(), main: render[page](), footer: footerMarkup() };
}

function connectPage() {
  if (page === 'home') { hookHero(); hookReels(); }
  if (page === 'order') hookCheckout();
  if (page === 'menu') hookMenu();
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
  return destination && ['home', 'menu', 'order', 'visit'].includes(destination) &&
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
    if (menuFilter) filterMenu();
    else {
      drawPage();
      if (!restore) main.focus({ preventScroll: true });
    }
    window.scrollTo(0, position);
  }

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
  const changed = JSON.stringify(content) !== JSON.stringify(result.content);
  content = result.content;
  if (page === 'order') reconcileCheckout(changed);
  else if (changed) {
    activePhoto = wantedPhoto = 0;
    drawPage();
  }
}

function start() {
  if (portable || draft || cart.size || page === 'order') drawPage();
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
  window.addEventListener('pageshow', (event) => { if (event.persisted) refreshContent(); });
  refreshContent();
}

if (browser) start();
