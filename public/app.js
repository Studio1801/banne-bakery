import { groups, seed, shop } from './seed.js';
import { dateLabel, dayNames, localClock, money, pickupDates, slotsFor, timeLabel, weekdays } from './rules.js';
import { mountOwner } from './owner.js';

const browser = typeof window !== 'undefined';
const portable = browser && Boolean(window.banneDemoRequest);
const pages = { home: 'B’anne Bakery | Japantown, San Jose', menu: 'Menu | B’anne Bakery',
  order: 'Pickup Order | B’anne Bakery', visit: 'Visit | B’anne Bakery', owner: 'Owner | B’anne Bakery',
  '404': 'Page not found | B’anne Bakery' };
const publicPaths = new Map([['/', 'home'], ['/menu', 'menu'], ['/order', 'order'], ['/visit', 'visit']]);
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
const orderLink = (label = 'Order pickup') => '<a class="button" href="' + url('/order') + '">' + label + arrow + '</a>';
const phone = '<a href="tel:' + shop.tel + '">' + shop.phone + '</a>';
const address = esc(shop.street) + '<br>' + esc(shop.city);

function headerMarkup() {
  const presentation = portable ? '<div class="presentation-banner">Presentation demo <span>Sample orders and edits stay in this browser.</span></div>' : '';
  return presentation + (draft ? '<div class="draft-banner">Owner draft <a href="' + url('/owner') + '">Back to editor ' + arrow + '</a></div>' : '') +
    '<header class="masthead"><div class="page-width nav"><a class="brand" href="' + url('/') + '">' + logo +
    '</a><nav aria-label="Main navigation">' +
    [['menu', 'Menu'], ['visit', 'Visit']].map(([id, label]) =>
      '<a href="' + url('/' + id) + '"' + (page === id ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') +
    '<a class="button nav-order" href="' + url('/order') + '"' + (page === 'order' ? ' aria-current="page"' : '') + '>' +
    'Order<span class="cart-count"' + (count() ? '' : ' hidden') + '>' + count() + '</span></a></nav></div></header>';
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
    return '<a class="counter-item" href="' + url('/menu', 'group=' + group.id) + '"><span class="counter-art">' + groupPhoto(id) +
      '</span><span class="counter-caption"><strong>' + esc(group.name) + '</strong>' + arrow +
      '</span><span class="counter-spec"><small>' + esc(item.name) + '</small><small>' + esc(line) + '</small></span></a>';
  }).join('') + '</div>';
}

function heroFrame(index) {
  const photo = content.photos[(activePhoto + index) % content.photos.length];
  const product = content.items.find(({ id }) => id === caseItems[photo.src]);
  const price = product?.soldOut ? 'Sold out' : product ? money(product.cents) : '';
  return {
    photo,
    item: product?.id || '',
    cutout: photo.src.startsWith('/assets/case-'),
    caption: '<span>' + esc(product?.name || photo.alt) + '</span>' + (price ? '<span>' + esc(price) + '</span>' : '') +
      (product && !product.soldOut && product.cents !== null && !draft ? '<button type="button" class="hero-add" data-quantity="' + product.id +
        ':plus" aria-label="Add ' + esc(product.name) + ' to your bag">' + (cart.get(product.id) ? 'Added · ' + cart.get(product.id) : 'Add') + '</button>' : '')
  };
}

function heroFigure(index) {
  const { photo, item, cutout, caption } = heroFrame(index);
  return '<figure class="hero-figure ' + (index ? 'hero-secondary' : 'hero-primary') + '"' +
    (index && content.photos.length === 1 ? ' hidden' : '') + '><div class="hero-image' +
    (cutout ? ' is-cutout' : '') + '" id="' + (index ? 'hero-companion' : 'hero-image') + '">' +
    image(photo, 'width="720" height="520" ' + (index ? '' : 'fetchpriority="high" ') + 'draggable="false" data-hero-photo data-product="' + item + '"') +
    '</div><figcaption class="hero-caption" id="' + (index ? 'companion-caption"' : 'hero-caption" aria-live="polite"') +
    '>' + caption + '</figcaption></figure>';
}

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
  const source = content.photos;
  const pictures = [source[index], source[(index + 1) % source.length]];
  const ready = await Promise.all(pictures.map(({ src }) => decodePhoto(asset(src))));
  if (revision !== photoRevision || page !== 'home' || content.photos !== source) return;
  if (!ready.every(Boolean)) {
    wantedPhoto = activePhoto;
    document.querySelector('#announcement').textContent = 'This photo is unavailable.';
    return;
  }
  activePhoto = index;
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  main.querySelectorAll('.hero-figure').forEach((figure, index) => {
    const well = figure.querySelector('.hero-image');
    const previous = well.querySelector('[data-hero-photo]');
    const { photo, item, cutout, caption } = heroFrame(index);
    const next = previous.cloneNode();
    next.src = asset(photo.src);
    next.alt = photo.alt;
    next.dataset.product = item;
    next.removeAttribute('fetchpriority');
    if (motion) {
      well.querySelector('.hero-ghost')?.remove();
      const ghost = previous.cloneNode();
      ghost.removeAttribute('data-hero-photo');
      ghost.className = 'hero-ghost' + (well.classList.contains('is-cutout') ? ' was-cutout' : '');
      ghost.setAttribute('aria-hidden', 'true');
      ghost.alt = '';
      well.append(ghost);
      const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 185, easing: 'cubic-bezier(.2,.7,.2,1)'
      });
      fade.onfinish = () => ghost.remove();
      next.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 185, easing: 'ease-out' });
    }
    previous.replaceWith(next);
    well.classList.toggle('is-cutout', cutout);
    figure.querySelector('figcaption').innerHTML = caption;
  });
  const controls = main.querySelectorAll('[data-slide]');
  controls.forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.slide) === activePhoto)));
}

function home() {
  return '<section class="home-hero" aria-label="B’anne Bakery in Japantown"><div class="page-width hero-inner">' +
    '<div class="hero-stage' + (content.photos.length === 1 ? ' is-single' : '') + '"><div class="hero-heading"><p class="location">224 Jackson Street · San Jose</p>' +
    '<div class="hero-wordmark">' + logo + '</div><h1>' +
    esc(content.title).replaceAll('\n', ' ') + '</h1><p class="hero-intro">' + esc(content.intro) + '</p>' + orderLink() + '</div>' +
    heroFigure(0) + heroFigure(1) + '</div>' +
    '<div class="hero-label"><div class="photo-picker" role="group" aria-label="Bakery photos"' + (content.photos.length < 2 ? ' hidden' : '') +
    '>' + content.photos.map((photo, index) =>
      '<button type="button" data-slide="' + index + '" aria-label="Show ' + esc(photo.alt) +
      '" aria-pressed="' + (index === activePhoto) + '"><span>' + esc(photo.alt) + '</span></button>').join('') + '</div><a class="hero-hours" href="' + url('/visit') + '">' +
    esc(hoursSummary()) + '</a></div></div></section>' +
    '<section class="counter"><div class="page-width"><div class="section-heading"><h2>At the counter</h2><a href="' +
    url('/menu') + '">See the full menu ' + arrow + '</a></div>' + menuIndex() + '</div></section>' +
    '<section class="page-width feature"><div class="feature-inside">' + image(content.featurePhoto, 'loading="lazy" width="870" height="818"') +
    '<div><p class="location">B’anne’s bread</p><h2>' + esc(content.featureTitle) +
    '</h2><p>' + esc(content.featureText) + '</p><a href="' + url('/menu', 'group=bread') +
    '">Browse the breads ' + arrow + '</a></div></div></section>' +
    '<section class="page-width home-visit"><div><h2>' + esc(content.visitTitle) + '</h2><p>' + address + '</p>' + phone +
    '</div><a class="button" href="' + url('/visit') + '">Plan your visit ' + arrow + '</a></section>';
}

function stepPhoto(direction) {
  const target = (wantedPhoto + direction + content.photos.length) % content.photos.length;
  showPhoto(target);
  return target;
}

function hookHero() {
  const figure = main.querySelector('.hero-stage');
  const controls = main.querySelector('.photo-picker');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let start;
  const rest = () => figure.querySelectorAll('.hero-figure').forEach((fig) => {
    fig.style.removeProperty('--tilt-x'); fig.style.removeProperty('--tilt-y');
    fig.style.removeProperty('--shift-x'); fig.style.removeProperty('--shift-y');
  });
  // Photos lean toward the pointer, the near one more than the far one, so the case feels deep.
  figure.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || still.matches) return;
    const box = figure.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width * 2 - 1;
    const y = (event.clientY - box.top) / box.height * 2 - 1;
    figure.querySelectorAll('.hero-figure').forEach((fig, index) => {
      const depth = index ? -.7 : 1;
      fig.style.setProperty('--tilt-y', (x * 9 * depth).toFixed(2) + 'deg');
      fig.style.setProperty('--tilt-x', (-y * 7 * depth).toFixed(2) + 'deg');
      fig.style.setProperty('--shift-x', (x * 14 * depth).toFixed(1) + 'px');
      fig.style.setProperty('--shift-y', (y * 8 * depth).toFixed(1) + 'px');
    });
  });
  figure.addEventListener('pointerleave', rest);
  figure.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.target.closest('.hero-figure') && !event.target.closest('button')) start = event.clientX;
  });
  figure.addEventListener('pointercancel', () => { start = undefined; });
  figure.addEventListener('pointerup', (event) => {
    if (!event.isPrimary || start === undefined) return;
    const distance = event.clientX - start;
    if (Math.abs(distance) > 40) stepPhoto(distance < 0 ? 1 : -1);
    else if (Math.abs(distance) <= 6) stepPhoto(1); // a tap on a photo brings up the next one
    start = undefined;
  });
  controls.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const target = stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
    controls.querySelector('[data-slide="' + target + '"]')?.focus();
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

function menu() {
  const selected = groups.find((group) => group.id === params.get('group'));
  const filters = [{ id: '', name: 'All' }, ...groups];
  return '<div class="page-width subpage"><header class="page-heading"><h1>At the counter.</h1><p>Bread, pastries, lunch, and drinks from B’anne Bakery.</p></header>' +
    '<nav class="group-nav" aria-label="Menu categories">' + filters.map(({ id, name }) =>
      '<a data-filter="' + id + '" href="' + url('/menu', id ? 'group=' + id : '') + '"' +
      (id === (selected?.id || '') ? ' aria-current="page"' : '') + '>' + esc(name) + '</a>').join('') + '</nav>' +
    '<div id="menu-sections">' + groups.map((group) => '<section class="menu-section" data-menu-group="' + group.id + '"' +
      (selected && selected.id !== group.id ? ' hidden' : '') + '><div class="menu-group-title"><h2>' + esc(group.name) +
      '</h2><span>' + esc(group.detail) + '</span></div><div class="menu-items">' +
      content.items.filter((item) => item.group === group.id).map((item) => itemRow(item, false)).join('') +
      '</div></section>').join('') + '</div>' +
    '<div id="menu-bag" class="menu-bag"' + (count() && !draft ? '' : ' hidden') + '>' + orderLink('View bag (' + count() + ')') + '</div></div>';
}

function filterMenu() {
  const selected = groups.find((group) => group.id === params.get('group'));
  main.querySelectorAll('[data-filter]').forEach((link) => {
    if (link.dataset.filter === (selected?.id || '')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  main.querySelectorAll('[data-menu-group]').forEach((section) => {
    section.hidden = Boolean(selected && selected.id !== section.dataset.menuGroup);
  });
  const current = main.querySelector('[data-filter][aria-current="page"]');
  if (!current) return;
  const nav = current.parentElement;
  const rail = nav.getBoundingClientRect();
  const item = current.getBoundingClientRect();
  if (item.right > rail.right) nav.scrollLeft += item.right - rail.right + 8;
  else if (item.left < rail.left) nav.scrollLeft -= rail.left - item.left + 8;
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

const render = { home, menu, order, visit, owner: ownerLanding, '404': () =>
  '<section class="page-width subpage error-page"><h1>This page is off the menu.</h1><p>Find the bakery, browse the menu, or start a pickup order.</p>' +
  '<a class="button" href="' + url('/') + '">Back to B’anne ' + arrow + '</a></section>' };

export function renderStatic(destination) {
  page = destination;
  return { title: pages[page], header: headerMarkup(), main: render[page](), footer: footerMarkup() };
}

function connectPage() {
  if (page === 'home') hookHero();
  if (page === 'order') hookCheckout();
  if (page === 'menu') filterMenu();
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
