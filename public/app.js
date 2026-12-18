import { groups, seed, shop } from './seed.js';
import { dateLabel, dayNames, localClock, money, pickupDates, slotsFor, timeLabel, weekdays } from './rules.js';
import { mountOwner } from './owner.js';

const title = 'B’anne Bakery';
const params = new URLSearchParams(location.search);
const portable = Boolean(window.banneDemoRequest);
const allowedPages = ['home', 'menu', 'order', 'visit', 'owner', '404'];
const requestedPage = portable ? params.get('page') || 'home' : document.body.dataset.page;
const page = allowedPages.includes(requestedPage) ? requestedPage : '404';
const draft = params.get('draft') === '1' && page !== 'owner';
const main = document.querySelector('#main');
const arrow = '<span aria-hidden="true">↗</span>';
let content = seed;
let mode = 'offline';
let activePhoto = 0;
let draftError = '';
let token = newToken();
let cart = readCart();

function newToken() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte, index) =>
    ([4, 6, 8, 10].includes(index) ? '-' : '') + byte.toString(16).padStart(2, '0')).join('');
}

function readCart() {
  try {
    const stored = JSON.parse(sessionStorage.getItem('banne-cart') || '{}');
    return new Map(Object.entries(stored).filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0 && quantity <= 20));
  } catch { return new Map(); }
}

function persistCart() {
  try { sessionStorage.setItem('banne-cart', JSON.stringify(Object.fromEntries(cart))); } catch {}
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
const count = () => [...cart.values()].reduce((n, quantity) => n + quantity, 0);
const orderLink = (label = 'Order pickup') => '<a class="button" href="' + url('/order') + '">' + label + arrow + '</a>';
const phone = '<a href="tel:' + shop.tel + '">' + shop.phone + '</a>';
const address = esc(shop.street) + '<br>' + esc(shop.city);

function nav() {
  document.querySelector('#header').innerHTML = (draft ? '<div class="draft-banner">Owner draft <a href="' + url('/owner') + '">Back to editor ' + arrow + '</a></div>' : '') +
    '<header class="masthead"><div class="page-width nav"><a class="brand" href="' + url('/') + '">' + logo +
    '</a><nav aria-label="Main navigation">' +
    [['menu', 'Menu'], ['visit', 'Visit']].map(([id, label]) =>
      '<a href="' + url('/' + id) + '"' + (page === id ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') +
    '<a class="button nav-order" href="' + url('/order') + '"' + (page === 'order' ? ' aria-current="page"' : '') + '>' +
    'Order<span class="cart-count"' + (count() ? '' : ' hidden') + '>' + count() + '</span></a></nav></div></header>';
}

function footer() {
  document.querySelector('#footer').innerHTML = '<footer class="site-footer"><div class="page-width footer-top">' +
    '<a href="' + url('/') + '" class="footer-logo">' + logo + '</a><p>' + address + '</p><p>' + esc(hoursSummary()) + '<br>' + phone +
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

function renderHeroImage() {
  const stage = main.querySelector('#hero-image');
  if (!stage) return;
  const positions = [activePhoto, (activePhoto + 1) % content.photos.length];
  const photos = positions.map((index) => content.photos[index]);
  const labels = ['#hero-caption', '#companion-caption'];
  [stage, main.querySelector('#hero-companion')].forEach((well, index) => {
    const photo = photos[index];
    const product = content.items.find(({ id }) => id === caseItems[photo.src]);
    well.classList.toggle('is-cutout', photo.src.startsWith('/assets/case-'));
    well.innerHTML = image(photo, 'width="720" height="520" ' + (index === 0 ? 'fetchpriority="high" ' : '') + 'draggable="false"');
    well.parentElement.hidden = index === 1 && content.photos.length === 1;
    const price = product?.soldOut ? 'Sold out' : product ? money(product.cents) : '';
    main.querySelector(labels[index]).innerHTML =
      '<span>' + esc(product?.name || photo.alt) + '</span>' + (price ? '<span>' + esc(price) + '</span>' : '');
  });
  main.querySelector('.hero-stage').classList.toggle('is-single', content.photos.length === 1);
  main.querySelectorAll('[data-slide]').forEach((button) =>
    button.setAttribute('aria-pressed', String(Number(button.dataset.slide) === activePhoto)));
}

function home() {
  return '<section class="home-hero" aria-label="B’anne Bakery in Japantown"><div class="page-width hero-inner">' +
    '<div class="hero-stage"><div class="hero-heading"><p class="location">224 Jackson Street · San Jose</p>' +
    '<div class="hero-wordmark">' + logo + '</div><h1>' +
    esc(content.title).replaceAll('\n', ' ') + '</h1><p class="hero-intro">' + esc(content.intro) + '</p>' + orderLink() + '</div>' +
    '<figure class="hero-figure hero-primary"><div class="hero-image" id="hero-image"></div>' +
    '<figcaption id="hero-caption" class="hero-caption" aria-live="polite"></figcaption></figure>' +
    '<figure class="hero-figure hero-secondary"><div class="hero-image" id="hero-companion"></div>' +
    '<figcaption id="companion-caption" class="hero-caption"></figcaption></figure></div>' +
    '<div class="hero-label"><div class="photo-picker" role="group" aria-label="Bakery photos"' + (content.photos.length < 2 ? ' hidden' : '') +
    '>' + content.photos.map((photo, index) =>
      '<button type="button" data-slide="' + index + '" aria-label="Show ' + esc(photo.alt) +
      '" aria-pressed="false">' + esc(photo.alt) + '</button>').join('') + '</div><a class="hero-hours" href="' + url('/visit') + '">' +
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
  activePhoto = (activePhoto + direction + content.photos.length) % content.photos.length;
  renderHeroImage();
}

function hookHero() {
  renderHeroImage();
  const figure = main.querySelector('.hero-stage');
  const controls = main.querySelector('.photo-picker');
  let start;
  figure.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.target.closest('.hero-figure')) start = event.clientX;
  });
  figure.addEventListener('pointercancel', () => { start = undefined; });
  figure.addEventListener('pointerup', (event) => {
    const distance = event.clientX - start;
    if (event.isPrimary && Math.abs(distance) > 40) stepPhoto(distance < 0 ? 1 : -1);
    start = undefined;
  });
  controls.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
    controls.querySelector('[aria-pressed=true]')?.focus();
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
  const displayed = selected ? [selected] : groups;
  return '<div class="page-width subpage"><header class="page-heading"><h1>At the counter.</h1><p>Bread, pastries, lunch, and drinks from B’anne Bakery.</p></header>' +
    '<nav class="group-nav" aria-label="Menu categories"><a href="' + url('/menu') + '"' + (!selected ? ' aria-current="page"' : '') +
    '>All</a>' + groups.map((group) => '<a href="' + url('/menu', 'group=' + group.id) + '"' +
    (selected?.id === group.id ? ' aria-current="page"' : '') + '>' + esc(group.name) + '</a>').join('') + '</nav>' +
    displayed.map((group) => '<section class="menu-section"><div class="menu-group-title"><h2>' + esc(group.name) + '</h2><span>' +
    esc(group.detail) + '</span></div><div class="menu-items">' + content.items.filter((item) => item.group === group.id)
      .map((item) => itemRow(item, false)).join('') + '</div></section>').join('') +
    '<div id="menu-bag" class="menu-bag"' + (count() && !draft ? '' : ' hidden') + '>' + orderLink('View bag (' + count() + ')') + '</div></div>';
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

function order() {
  const dates = pickupDates(content);
  const panel = mode === 'offline' ? helpLink() :
    '<p class="checkout-explainer">' + (draft ? 'Checkout is disabled while previewing a draft.' : mode === 'demo' ?
    'Demo checkout. Use sample details. Your order stays in the demo and the bakery receives no email.' : 'Pay when you pick up at 224 Jackson Street.') + '</p>';
  return '<div class="page-width subpage"><header class="page-heading"><h1>Order for pickup.</h1><p>Choose your items, reserve a time, and pay at the bakery.</p></header>' +
    '<div class="order-grid"><section class="order-items" aria-label="Choose items">' +
    '<div class="mobile-review" id="mobile-review"' + (count() && !draft ? '' : ' hidden') +
    '><a class="button" href="#checkout">Review pickup (' + count() + ') ' + arrow + '</a></div>' +
    groups.map((group, index) => '<details class="order-group"' + ((!count() && !index) || content.items.some((item) => item.group === group.id && cart.has(item.id)) ? ' open' : '') +
      '><summary><span>' + esc(group.name) + '</span><span class="details-marker" aria-hidden="true"></span></summary><div>' +
      content.items.filter((item) => item.group === group.id).map((item) => itemRow(item)).join('') + '</div></details>').join('') +
    '</section><section id="checkout" class="checkout" aria-labelledby="checkout-title"><h2 id="checkout-title">Your pickup</h2>' + panel +
    '<div id="bag">' + bag() + '</div><form id="checkout-form"><div class="form-pair"><label>Pickup date<select required name="date">' +
    '<option value="">Choose date</option>' + dates.map((date) => '<option value="' + date + '">' + dateLabel(date) + '</option>').join('') +
    '</select></label><label>Pickup time<select required name="time" disabled><option value="">Choose time</option></select></label></div>' +
    '<p class="field-hint">Times are local to San Jose.</p><label>Name<input name="name" autocomplete="name" required maxlength="90"></label>' +
    '<label>Phone<input name="phone" type="tel" autocomplete="tel" required maxlength="24"></label>' +
    '<label>Notes <span class="muted">(optional)</span><textarea name="notes" rows="2" maxlength="500"></textarea></label>' +
    '<p id="checkout-status" class="form-status" role="status"></p><button type="submit" class="button order-submit"' +
    (draft || mode === 'offline' || !dates.length ? ' disabled' : '') + '>' + (mode === 'demo' ? 'Place demo order' : 'Place pickup order') + '</button>' +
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
  const row = main.querySelector('[data-item="' + id + '"]');
  if (row && source?.matches('[data-quantity]')) {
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
    if (draft || mode === 'offline') return;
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
      cart.clear();
      persistCart();
      nav();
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

async function start() {
  try {
    const result = await request('content' + (draft ? '?draft=1' : ''));
    content = result.content;
    mode = result.mode;
  } catch (error) {
    if (draft) draftError = error.message;
  }
  nav();
  footer();
  main.setAttribute('aria-busy', 'false');
  if (draftError) {
    main.innerHTML = '<section class="page-width subpage"><h1>Draft preview unavailable.</h1><p>' + esc(draftError) +
      '</p><a class="button" href="' + url('/owner') + '">Owner sign-in</a></section>';
    return;
  }
  if (page === 'owner') {
    mountOwner(main, { request, url, esc, asset, portable });
    return;
  }
  const render = { home, menu, order, visit, '404': () =>
    '<section class="page-width subpage error-page"><h1>This page is off the menu.</h1><p>Find the bakery, browse the menu, or start a pickup order.</p>' +
    '<a class="button" href="' + url('/') + '">Back to B’anne ' + arrow + '</a></section>' };
  main.innerHTML = render[page]();
  if (page === 'home') hookHero();
  if (page === 'order') hookCheckout();
  main.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.slide !== undefined) {
      activePhoto = Number(button.dataset.slide);
      renderHeroImage();
    }
    if (button.dataset.quantity) updateCart(...button.dataset.quantity.split(':'), button);
    if (button.dataset.remove) updateCart(button.dataset.remove, 'clear', button);
  });
}

start();
