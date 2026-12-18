// B’anne website editor. Loads the site content, edits it in place, and saves it back in one go.
const app = document.querySelector('#app');
const tabs = [['home', 'Home page'], ['videos', 'Videos'], ['menu', 'Menu'], ['story', 'Our story'], ['visit', 'Visit & hours'], ['business', 'Business info']];
const editable = ['title', 'intro', 'photos', 'visitTitle', 'visitIntro', 'visitPhoto', 'visitCaption', 'hours', 'exceptions',
  'business', 'reelsTitle', 'reels', 'split', 'menu', 'menuNote', 'story'];
const dayOrder = [1, 2, 3, 4, 5, 6, 0];
const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

let backend = null;
let open = false;
let saved = null;
let state = null;
let tab = new URLSearchParams(location.search).get('tab') || 'home';
let status = { kind: '', text: '' };
let busy = false;
const invalid = new Set();
const uploading = new Map(); // path -> percent

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = (value) => JSON.parse(JSON.stringify(value));
const dirty = () => state && JSON.stringify(state) !== JSON.stringify(saved);
const getAt = (path) => path.split('.').reduce((node, key) => node?.[key], state);
function setAt(path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((node, key) => node[key], state)[last] = value;
}

async function api(action, payload) {
  const response = await fetch('/api/' + action, payload === undefined ? { cache: 'no-store' } : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}

// ---------- Start ----------

async function boot() {
  try {
    const session = await api('session');
    open = Boolean(session.open);
    if (!session.enabled) return setupScreen(session);
    if (!session.signedIn) return signinScreen();
    await load();
  } catch (error) {
    app.innerHTML = '<p class="boot">' + esc(error.message) + '</p>';
  }
}

function setupScreen() {
  app.innerHTML = '<div class="signin"><form><img src="/assets/logo.svg" alt="B’anne Japantown" width="215" height="74">' +
    '<h1>The editor isn’t switched on yet</h1><p>In Vercel, add an environment variable named <strong>OWNER_PASSWORD</strong> with the password you want to use, then redeploy. This page will then ask for that password.</p></form></div>';
}

function signinScreen(message = '') {
  app.innerHTML = '<div class="signin"><form id="signin"><img src="/assets/logo.svg" alt="B’anne Japantown" width="215" height="74">' +
    '<h1>Website editor</h1><p>Sign in to change the text, photos, videos and menu on your website.</p>' +
    '<label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required autofocus></label>' +
    '<button class="primary" type="submit">Sign in</button>' + (message ? '<p class="error" role="alert">' + esc(message) + '</p>' : '') + '</form></div>';
  app.querySelector('#signin').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.target.querySelector('button');
    button.disabled = true;
    try {
      await api('login', { password: event.target.elements.password.value });
      if (state) render(); else await load();
    } catch (error) { signinScreen(error.message); }
  });
}

async function load() {
  const result = await api('site');
  backend = result.backend;
  saved = Object.fromEntries(editable.map((key) => [key, clone(result.content[key])]));
  state = clone(saved);
  render();
}

// ---------- Field builders ----------

function textField(path, label, options = {}) {
  const value = getAt(path) ?? '';
  const id = 'f-' + path.replaceAll('.', '-');
  const attrs = ' id="' + id + '" data-path="' + path + '"' + (options.max ? ' maxlength="' + options.max + '"' : '') +
    (options.placeholder ? ' placeholder="' + esc(options.placeholder) + '"' : '');
  const input = options.area
    ? '<textarea rows="' + (options.rows || 3) + '"' + attrs + '>' + esc(value) + '</textarea>'
    : '<input type="' + (options.type || 'text') + '"' + attrs + ' value="' + esc(value) + '">';
  return '<div class="field"><label for="' + id + '"><span>' + esc(label) + '</span></label>' + input +
    (options.hint ? '<small>' + esc(options.hint) + '</small>' : '') + '</div>';
}

function thumb(src, tall, video, poster) {
  if (!src) return '<div class="thumb' + (tall ? ' tall' : '') + '"><div class="empty">No photo yet</div></div>';
  if (video) return '<div class="thumb tall"><video src="' + esc(src) + '"' + (poster ? ' poster="' + esc(poster) + '"' : '') + ' muted playsinline preload="metadata" controls></video></div>';
  return '<div class="thumb' + (tall ? ' tall' : '') + '"><img src="' + esc(src) + '" alt=""></div>';
}

function progress(path) {
  if (!uploading.has(path)) return '';
  return '<div><progress max="100" value="' + uploading.get(path) + '" data-progress="' + path + '"></progress><span class="upload-note">Uploading… keep this page open.</span></div>';
}

function listTools(listPath, index, length, noun) {
  return '<div class="tools">' +
    (index > 0 ? '<button type="button" class="quiet" data-act="move" data-path="' + listPath + '" data-index="' + index + '" data-dir="-1" aria-label="Move ' + noun + ' up">↑ Up</button>' : '') +
    (index < length - 1 ? '<button type="button" class="quiet" data-act="move" data-path="' + listPath + '" data-index="' + index + '" data-dir="1" aria-label="Move ' + noun + ' down">↓ Down</button>' : '') +
    '<button type="button" class="quiet danger" data-act="remove" data-path="' + listPath + '" data-index="' + index + '">Remove</button></div>';
}

// A single photo: preview, replace, and its description.
function photoField(path, label, options = {}) {
  const photo = getAt(path);
  const actions = '<div class="media-actions"><button type="button" class="secondary" data-act="pick" data-path="' + path + '" data-kind="image">' +
    (photo?.src ? 'Replace photo' : 'Add photo') + '</button>' +
    (options.optional && photo ? '<button type="button" class="quiet danger" data-act="clear" data-path="' + path + '">Remove photo</button>' : '') + '</div>';
  return '<div class="media">' + thumb(photo?.src, options.tall) + '<div class="media-body">' + (options.bare ? '' : '<span><strong>' + esc(label) + '</strong></span>') +
    (photo ? textField(path + '.alt', 'Describe the photo', { max: 200, hint: 'A few words for people using screen readers.' }) : '') +
    actions + progress(path) + (options.extra || '') + '</div></div>';
}

// ---------- Tabs ----------

const views = {
  home() {
    const photos = state.photos;
    return '<p class="intro">The first page people see. Changes go live when you press Save.</p>' +
      '<section class="panel"><h2>Top of the page</h2><p class="help">The white card over the photos.</p>' +
      textField('title', 'Headline', { area: true, rows: 2, max: 80, hint: 'Press Enter to start a new line. Two short lines look best.' }) +
      textField('intro', 'Line under the headline', { max: 200 }) + '</section>' +
      '<section class="panel"><h2>Slideshow photos</h2><p class="help">These change every few seconds behind the card. Wide, bright photos work best.</p>' +
      photos.map((photo, index) => '<div class="item"><div class="item-head"><h3>Photo ' + (index + 1) + '</h3>' +
        (photos.length > 1 ? listTools('photos', index, photos.length, 'photo') : '') + '</div>' + photoField('photos.' + index, 'Photo ' + (index + 1), { bare: true }) + '</div>').join('') +
      (photos.length < 8 ? '<button type="button" class="secondary add" data-act="append" data-path="photos" data-kind="image">+ Add a photo</button>' : '') +
      progress('photos.new') + '</section>' +
      '<section class="panel"><h2>Photo and text under the videos</h2><p class="help">The half photo, half text block.</p>' +
      photoField('split.photo', 'Photo') + textField('split.title', 'Heading', { max: 80 }) + textField('split.text', 'Text', { area: true, rows: 2, max: 300 }) +
      textField('split.link', 'Link to Our story', { max: 40, hint: 'Leave empty to hide the link.' }) + '</section>' +
      '<section class="panel"><h2>Bottom of the page</h2>' +
      textField('visitTitle', 'Heading above the address', { max: 80, hint: 'Also the heading of the Visit page.' }) + '</section>';
  },

  videos() {
    const reels = state.reels;
    return '<p class="intro">Short clips that play silently on the home page. Vertical videos from Instagram or a phone work best.</p>' +
      '<section class="panel">' + textField('reelsTitle', 'Section heading', { max: 80 }) + '</section>' +
      '<section class="panel"><h2>Videos</h2><p class="help">MP4 files play everywhere. Keep clips under a minute so the page stays quick.</p>' +
      (reels.length ? '' : '<p class="hint">No videos. The section is hidden until you add one.</p>') +
      reels.map((reel, index) => '<div class="item"><div class="item-head"><h3>Video ' + (index + 1) + '</h3>' + listTools('reels', index, reels.length, 'video') + '</div>' +
        '<div class="media">' + thumb(reel.video, true, true, reel.poster) + '<div class="media-body">' +
        textField('reels.' + index + '.title', 'Caption', { max: 80 }) +
        '<div class="media-actions"><button type="button" class="secondary" data-act="pick" data-path="reels.' + index + '" data-kind="video">Replace video</button></div>' +
        progress('reels.' + index) + '</div></div></div>').join('') +
      (reels.length < 12 ? '<button type="button" class="secondary add" data-act="append" data-path="reels" data-kind="video">+ Add a video</button>' : '') +
      progress('reels.new') + '</section>';
  },

  menu() {
    const sections = state.menu;
    return '<p class="intro">Your menu page. Open a section to change names, prices and descriptions, or mark something sold out for the day.</p>' +
      sections.map((section, index) => '<details class="section-card"' + (openSections.has(index) ? ' open' : '') + ' data-section="' + index + '">' +
        '<summary><strong>' + esc(section.title || 'Untitled section') + '</strong><span>' + section.items.length + ' item' + (section.items.length === 1 ? '' : 's') +
        (section.items.some((item) => item.soldOut) ? ' · some sold out' : '') + '</span></summary><div class="section-body">' +
        '<div class="row">' + textField('menu.' + index + '.title', 'Section name', { max: 60 }) +
        textField('menu.' + index + '.jump', 'Shortcut at the top of the menu', { max: 30, hint: 'Optional. Leave empty for no shortcut.' }) + '</div>' +
        textField('menu.' + index + '.note', 'Note under the section name', { max: 200, placeholder: 'Optional' }) +
        '<div class="menu-rows">' + section.items.map((item, row) => menuRow(index, row, section.items.length)).join('') + '</div>' +
        '<div class="media-actions"><button type="button" class="secondary" data-act="add-item" data-index="' + index + '">+ Add an item</button>' +
        '<span class="spacer"></span>' + listTools('menu', index, sections.length, 'section').replace('>Remove<', '>Remove section<') + '</div>' +
        '</div></details>').join('') +
      '<button type="button" class="secondary add" data-act="add-section">+ Add a section</button>' +
      '<section class="panel"><h2>Small print</h2>' + textField('menuNote', 'Line at the bottom of the menu', { max: 200 }) + '</section>';
  },

  story() {
    const story = state.story;
    const sections = story.sections;
    return '<p class="intro">The Our story page.</p>' +
      '<section class="panel"><h2>Top of the page</h2>' + textField('story.title', 'Page title', { max: 80 }) +
      textField('story.lede', 'Opening line', { max: 200 }) +
      textField('story.intro', 'Intro', { area: true, rows: 3, max: 1200, hint: 'Leave a blank line between paragraphs.' }) +
      photoField('story.topPhoto', 'Wide photo under the intro', { optional: true }) + '</section>' +
      '<section class="panel"><h2>Sections</h2><p class="help">Each section is a heading and some text. Add a photo to put it beside the text.</p>' +
      sections.map((section, index) => '<div class="item"><div class="item-head"><h3>' + esc(section.heading || 'Section ' + (index + 1)) + '</h3>' +
        listTools('story.sections', index, sections.length, 'section') + '</div>' +
        textField('story.sections.' + index + '.heading', 'Heading', { max: 80 }) +
        textField('story.sections.' + index + '.text', 'Text', { area: true, rows: 6, max: 3000, hint: 'Leave a blank line between paragraphs.' }) +
        photoField('story.sections.' + index + '.photo', 'Photo beside the text', {
          optional: true,
          extra: section.photo ? textField('story.sections.' + index + '.caption', 'Caption', { max: 200, placeholder: 'Optional' }) : ''
        }) + '</div>').join('') +
      (sections.length < 12 ? '<button type="button" class="secondary add" data-act="add-story">+ Add a section</button>' : '') + '</section>' +
      '<section class="panel"><h2>Photos at the end</h2><p class="help">Shown side by side at the bottom of the page.</p>' +
      story.endPhotos.map((photo, index) => '<div class="item"><div class="item-head"><h3>Photo ' + (index + 1) + '</h3>' +
        listTools('story.endPhotos', index, story.endPhotos.length, 'photo') + '</div>' + photoField('story.endPhotos.' + index, 'Photo ' + (index + 1), { bare: true }) + '</div>').join('') +
      (story.endPhotos.length < 4 ? '<button type="button" class="secondary add" data-act="append" data-path="story.endPhotos" data-kind="image">+ Add a photo</button>' : '') +
      progress('story.endPhotos.new') + '</section>';
  },

  visit() {
    const specials = Object.entries(state.exceptions).sort(([a], [b]) => a.localeCompare(b));
    return '<p class="intro">Opening hours show on the Visit page, the menu and the footer.</p>' +
      '<section class="panel"><h2>Opening hours</h2><p class="help">Untick a day to show it as closed.</p><div class="hours">' +
      dayOrder.map((day) => {
        const hours = state.hours[day];
        return '<div class="day"><strong>' + dayNames[day] + '</strong><label class="check"><input type="checkbox" data-act="day-open" data-day="' + day + '"' +
          (hours ? ' checked' : '') + '> Open</label>' + (hours
          ? '<div class="times"><input type="time" aria-label="' + dayNames[day] + ' opens" data-hour="' + day + '" data-which="0" value="' + hours[0] + '"><span>to</span>' +
            '<input type="time" aria-label="' + dayNames[day] + ' closes" data-hour="' + day + '" data-which="1" value="' + hours[1] + '"></div>'
          : '<span class="closed">Closed</span>') + '</div>';
      }).join('') + '</div></section>' +
      '<section class="panel"><h2>Special dates</h2><p class="help">Holidays and one-off changes. Past dates disappear from the site on their own.</p>' +
      specials.map(([date, hours]) => '<div class="special"><input type="date" aria-label="Date" data-special="' + date + '" value="' + date + '">' +
        '<label class="check"><input type="checkbox" data-act="special-closed" data-date="' + date + '"' + (hours ? '' : ' checked') + '> Closed all day</label>' +
        (hours ? '<div class="times"><input type="time" aria-label="Opens" data-special-time="' + date + '" data-which="0" value="' + hours[0] + '"><span>to</span>' +
          '<input type="time" aria-label="Closes" data-special-time="' + date + '" data-which="1" value="' + hours[1] + '"></div>' : '<span></span>') +
        '<button type="button" class="quiet danger" data-act="special-remove" data-date="' + date + '">Remove</button></div>').join('') +
      '<button type="button" class="secondary add" data-act="special-add">+ Add a date</button></section>' +
      '<section class="panel"><h2>Visit page</h2>' + textField('visitTitle', 'Heading', { max: 80 }) +
      textField('visitIntro', 'Intro', { area: true, rows: 3, max: 400 }) +
      photoField('visitPhoto', 'Photo') + textField('visitCaption', 'Photo caption', { max: 160, placeholder: 'Optional' }) + '</section>';
  },

  business() {
    return '<p class="intro">Contact details used across the whole site.</p><section class="panel">' +
      '<div class="row">' + textField('business.street', 'Street address', { max: 120 }) + textField('business.city', 'City, state and ZIP', { max: 120 }) + '</div>' +
      textField('business.phone', 'Phone number', { type: 'tel', max: 30 }) +
      textField('business.orderUrl', 'Online ordering link', { type: 'url', max: 500, hint: 'Every Order button on the site opens this link.' }) +
      textField('business.instagram', 'Instagram link', { type: 'url', max: 500 }) +
      textField('business.maps', 'Google Maps link', { type: 'url', max: 500, hint: 'Used by the Get directions button.' }) + '</section>';
  }
};

const openSections = new Set();

function menuRow(section, row, count) {
  const item = state.menu[section].items[row];
  const base = 'menu.' + section + '.items.' + row;
  const price = item.cents === null ? '' : (item.cents / 100).toFixed(2);
  return '<div class="menu-row' + (item.soldOut ? ' is-sold' : '') + '"><div class="names">' +
    '<input type="text" aria-label="Item name" placeholder="Item name" maxlength="90" data-path="' + base + '.name" value="' + esc(item.name) + '">' +
    '<input type="text" class="note" aria-label="Description for ' + esc(item.name) + '" placeholder="Description (optional)" maxlength="300" data-path="' + base + '.note" value="' + esc(item.note) + '"></div>' +
    '<div class="price"><input type="text" inputmode="decimal" aria-label="Price for ' + esc(item.name) + '" placeholder="Ask" data-price="' + base + '" value="' + price + '"' +
    (invalid.has(base) ? ' class="is-invalid"' : '') + '></div>' +
    '<label class="check"><input type="checkbox" data-act="sold" data-path="' + base + '.soldOut"' + (item.soldOut ? ' checked' : '') + '> Sold out</label>' +
    listTools('menu.' + section + '.items', row, count, item.name || 'item').replace('↑ Up', '↑').replace('↓ Down', '↓') + '</div>';
}

// ---------- Rendering ----------

function render() {
  const scroll = scrollY;
  const focusId = document.activeElement?.id;
  app.innerHTML = '<header class="top"><div class="top-row"><img src="/assets/logo.svg" alt="B’anne Japantown" width="215" height="74"><strong>Website editor</strong>' +
    '<span class="spacer"></span><a href="/" target="_blank" rel="noopener">View website ↗</a>' + (open ? '' : '<button type="button" class="quiet" data-act="signout">Sign out</button>') + '</div>' +
    '<nav class="tabs" role="tablist" aria-label="Parts of the website">' + tabs.map(([id, label]) =>
      '<button type="button" role="tab" data-act="tab" data-tab="' + id + '" aria-selected="' + (id === tab) + '">' + label + '</button>').join('') +
      '<span class="tab-ink" aria-hidden="true"></span></nav></header>' +
    '<main id="view">' + views[tab]() + '</main>' +
    '<div class="savebar"><div class="savebar-row"><p class="status" role="status" aria-live="polite"></p>' +
    '<button type="button" class="quiet" data-act="undo">Undo changes</button><button type="button" class="primary" data-act="save">Save changes</button></div></div>' +
    '<input type="file" id="picker" hidden>';
  updateBar();
  moveInk(false);
  scrollTo(0, scroll);
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

// The line under the tabs slides to the chosen tab.
function moveInk(animate) {
  const ink = app.querySelector('.tab-ink');
  const current = app.querySelector('[data-tab][aria-selected="true"]');
  if (!ink || !current) return;
  ink.classList.toggle('is-moving', animate && !still());
  ink.style.transform = 'translateX(' + current.offsetLeft + 'px)';
  ink.style.width = current.offsetWidth + 'px';
}
addEventListener('resize', () => moveInk(false));

// Fresh content eases in; the list item that was just added gets a gentle highlight.
function enter(element) {
  if (!element || still()) return;
  element.classList.remove('is-entering');
  void element.offsetWidth;
  element.classList.add('is-entering');
  clearTimeout(element.enterTimer);
  element.enterTimer = setTimeout(() => element.classList.remove('is-entering'), 900);
}

function rerenderView() {
  const scroll = scrollY;
  const view = app.querySelector('#view');
  view.classList.remove('is-entering');
  view.innerHTML = views[tab]();
  scrollTo(0, scroll);
  updateBar();
}

function updateBar() {
  const bar = app.querySelector('.status');
  if (!bar) return;
  const changed = dirty();
  const text = status.text || (changed ? 'You have unsaved changes.' : 'All changes are saved and live.');
  const kind = status.kind || (changed ? 'is-dirty' : '');
  if (bar.innerHTML !== text) {
    bar.innerHTML = text;
    if (!still()) { bar.classList.remove('is-fresh'); void bar.offsetWidth; }
    bar.className = 'status ' + kind + (still() ? '' : ' is-fresh');
  } else bar.className = 'status ' + kind + (bar.classList.contains('is-fresh') ? ' is-fresh' : '');
  app.querySelector('[data-act="save"]').disabled = busy || !changed;
  app.querySelector('[data-act="undo"]').hidden = !changed || busy;
}

function say(kind, text) { status = { kind, text }; updateBar(); }

// ---------- Editing ----------

app.addEventListener('input', (event) => {
  const target = event.target;
  if (!state) return;
  if (target.dataset.path && target.type !== 'checkbox') setAt(target.dataset.path, target.value);
  else if (target.dataset.price !== undefined) {
    const raw = target.value.trim().replace(/^\$/, '');
    const path = target.dataset.price;
    if (!raw) { setAt(path + '.cents', null); invalid.delete(path); }
    else if (/^\d{1,4}(\.\d{1,2})?$/.test(raw)) { setAt(path + '.cents', Math.round(Number(raw) * 100)); invalid.delete(path); }
    else invalid.add(path);
    target.classList.toggle('is-invalid', invalid.has(path));
  } else if (target.dataset.hour !== undefined && target.value) state.hours[target.dataset.hour][target.dataset.which] = target.value;
  else if (target.dataset.specialTime !== undefined && target.value) state.exceptions[target.dataset.specialTime][target.dataset.which] = target.value;
  else return;
  status = { kind: '', text: '' };
  updateBar();
});

app.addEventListener('change', (event) => {
  const target = event.target;
  if (target.dataset.special === undefined || !target.value) return;
  const before = target.dataset.special;
  if (target.value !== before) {
    if (state.exceptions[target.value] !== undefined) { say('is-error', 'That date is already on the list.'); target.value = before; return; }
    state.exceptions[target.value] = state.exceptions[before];
    delete state.exceptions[before];
    status = { kind: '', text: '' };
    rerenderView();
  }
});

app.addEventListener('toggle', (event) => {
  const card = event.target.closest?.('[data-section]');
  if (!card) return;
  const index = Number(card.dataset.section);
  if (card.open) openSections.add(index); else openSections.delete(index);
}, true);

app.addEventListener('click', async (event) => {
  const control = event.target.closest('[data-act]');
  if (!control || !state) return;
  const act = control.dataset.act;
  const path = control.dataset.path;
  const index = Number(control.dataset.index);
  status = { kind: '', text: '' };
  if (act === 'tab') {
    if (control.dataset.tab === tab) return;
    tab = control.dataset.tab;
    history.replaceState(null, '', '?tab=' + tab);
    app.querySelectorAll('[data-tab]').forEach((button) => button.setAttribute('aria-selected', String(button.dataset.tab === tab)));
    moveInk(true);
    const view = app.querySelector('#view');
    view.innerHTML = views[tab]();
    scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
    enter(view);
    updateBar();
    return;
  }
  if (act === 'save') return save();
  if (act === 'undo') {
    if (!confirm('Undo all changes since you last saved?')) return;
    state = clone(saved); invalid.clear(); render(); return;
  }
  if (act === 'signout') {
    if (dirty() && !confirm('You have unsaved changes. Sign out anyway?')) return;
    await api('logout', {}).catch(() => {});
    saved = state = null;
    return signinScreen();
  }
  let moved = null;
  if (act === 'move') {
    const list = getAt(path);
    const to = index + Number(control.dataset.dir);
    moved = to;
    [list[index], list[to]] = [list[to], list[index]];
    if (path === 'menu') swapOpen(index, to);
  }
  if (act === 'remove') {
    const list = getAt(path);
    if (path === 'menu' && !confirm('Remove the whole “' + (list[index].title || 'untitled') + '” section and its ' + list[index].items.length + ' items?')) return;
    if (path === 'photos' && list.length === 1) return say('is-error', 'Keep at least one slideshow photo.');
    await leave(control.closest('.menu-row, .section-card, .item'));
    list.splice(index, 1);
    if (path === 'menu') openSections.clear();
  }
  if (act === 'clear') setAt(path, null);
  if (act === 'sold') setAt(path, control.checked);
  if (act === 'add-item') {
    state.menu[index].items.push({ name: '', cents: null, note: '', soldOut: false });
    openSections.add(index);
    rerenderView();
    const rows = app.querySelectorAll('[data-section="' + index + '"] .menu-row');
    enter(rows[rows.length - 1]);
    rows[rows.length - 1]?.querySelector('input')?.focus();
    return;
  }
  if (act === 'add-section') {
    state.menu.push({ jump: '', title: 'New section', note: '', items: [] });
    openSections.add(state.menu.length - 1);
  }
  if (act === 'add-story') state.story.sections.push({ heading: '', text: '', photo: null, caption: '' });
  if (act === 'day-open') state.hours[control.dataset.day] = control.checked ? ['08:00', '14:00'] : null;
  if (act === 'special-closed') state.exceptions[control.dataset.date] = control.checked ? null : ['08:00', '14:00'];
  if (act === 'special-remove') { await leave(control.closest('.special')); delete state.exceptions[control.dataset.date]; }
  if (act === 'special-add') {
    const day = new Date();
    let date;
    do { date = new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10); day.setDate(day.getDate() + 1); }
    while (state.exceptions[date] !== undefined);
    state.exceptions[date] = null;
  }
  if (act === 'pick' || act === 'append') return pick(control);
  rerenderView();
  if (moved !== null) enter(app.querySelector('[data-path="' + path + '"][data-index="' + moved + '"]')?.closest('.menu-row, .section-card, .item'));
  if (act === 'add-section') enter(app.querySelector('[data-section="' + (state.menu.length - 1) + '"]'));
  if (act === 'add-story') { const items = app.querySelectorAll('#view .panel:nth-of-type(2) .item'); enter(items[items.length - 1]); }
  if (act === 'special-add') { const rows = app.querySelectorAll('.special'); enter([...rows].find((row) => row.querySelector('[data-special]')?.value === Object.keys(state.exceptions).sort().at(-1)) || rows[rows.length - 1]); }
});

function leave(element) {
  if (!element || still()) return Promise.resolve();
  element.classList.add('is-leaving');
  return new Promise((resolve) => setTimeout(resolve, 200));
}

function swapOpen(a, b) {
  const hadA = openSections.has(a), hadB = openSections.has(b);
  openSections.delete(a); openSections.delete(b);
  if (hadA) openSections.add(b);
  if (hadB) openSections.add(a);
}

addEventListener('beforeunload', (event) => { if (dirty() || uploading.size) { event.preventDefault(); event.returnValue = ''; } });

// ---------- Uploads ----------

function pick(control) {
  const picker = app.querySelector('#picker');
  const kind = control.dataset.kind;
  picker.accept = kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp';
  picker.value = '';
  picker.onchange = () => { if (picker.files[0]) receive(picker.files[0], kind, control.dataset.path, control.dataset.act === 'append'); };
  picker.click();
}

async function receive(file, kind, path, append) {
  const key = append ? path + '.new' : path;
  const label = kind === 'video' ? 'video' : 'photo';
  if (kind === 'video' && !/^video\/(mp4|quicktime|webm)$/.test(file.type)) return say('is-error', 'Choose an MP4, MOV or WebM video.');
  if (kind === 'image' && !/^image\//.test(file.type)) return say('is-error', 'Choose a JPEG, PNG or WebP photo.');
  if (file.size > 200 * 1024 * 1024) return say('is-error', 'That ' + label + ' is over 200 MB. Try a shorter clip.');
  uploading.set(key, 0);
  rerenderView();
  say('', 'Uploading your ' + label + '…');
  try {
    if (kind === 'image') {
      const src = await send(await shrink(file), key);
      const alt = (append ? '' : getAt(path)?.alt) || file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      const photo = { src, alt };
      if (append) getAt(path).push(photo); else setAt(path, photo);
    } else {
      const cover = await posterFrom(file).catch(() => null);
      const video = await send(file, key);
      const poster = cover ? await send(cover, key, true).catch(() => '') : '';
      if (append) getAt(path).push({ title: '', video, poster });
      else Object.assign(getAt(path), { video, poster });
    }
    uploading.delete(key);
    rerenderView();
    say('is-dirty', 'Uploaded. Press Save changes to put it on the website.');
  } catch (error) {
    uploading.delete(key);
    rerenderView();
    say('is-error', 'The ' + label + ' didn’t upload. ' + esc(error.message || 'Please try again.'));
  }
}

async function send(file, key, quiet) {
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[file.type];
  if (!extension) throw new Error('That file type isn’t supported.');
  const stem = (file.name || 'upload').replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'upload';
  const show = (percent) => {
    if (quiet) return;
    uploading.set(key, percent);
    const bar = app.querySelector('[data-progress="' + key + '"]');
    if (bar) bar.value = percent;
  };
  if (backend === 'blob') {
    const { upload } = await import('/vendor/blob-upload.js');
    const result = await upload('media/' + stem + '.' + extension, file, {
      access: 'public', handleUploadUrl: '/api/blob-upload', contentType: file.type,
      multipart: file.size > 8 * 1024 * 1024, onUploadProgress: ({ percentage }) => show(Math.round(percentage))
    });
    return result.url;
  }
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
  show(50);
  const { src } = await api('media-upload', { mime: file.type, base64 });
  show(100);
  return src;
}

// Big phone photos are scaled down before upload so pages stay fast.
async function shrink(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', .86));
    if (!blob || blob.type !== 'image/webp') return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch { return file; }
}

// A still from the clip, shown before the video starts playing.
async function posterFrom(file) {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto';
  const source = URL.createObjectURL(file);
  video.src = source;
  try {
    await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = reject; setTimeout(reject, 15000); });
    video.currentTime = Math.min(1, (video.duration || 3) / 3);
    await new Promise((resolve, reject) => { video.onseeked = resolve; setTimeout(reject, 8000); });
    const scale = Math.min(1, 720 / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', .8));
    if (!blob) throw new Error('No cover');
    return new File([blob], 'cover.webp', { type: 'image/webp' });
  } finally { URL.revokeObjectURL(source); }
}

// ---------- Saving ----------

async function save() {
  if (uploading.size) return say('is-error', 'Wait for the upload to finish, then save.');
  if (invalid.size) return say('is-error', 'One of the prices isn’t a number. Use something like 4.50, or leave it empty.');
  const missing = state.menu.flatMap((section) => section.items).some((item) => !item.name.trim());
  if (missing) return say('is-error', 'A menu item has no name. Add one or remove the item.');
  busy = true;
  app.querySelector('[data-act="save"]').classList.add('is-busy');
  say('', 'Saving…');
  try {
    const result = await api('save', { content: state });
    saved = Object.fromEntries(editable.map((key) => [key, clone(result.content[key])]));
    state = clone(saved);
    busy = false;
    status = { kind: 'is-ok', text: 'Saved. Your changes are live. <a href="/" target="_blank" rel="noopener">View website ↗</a>' };
    rerenderView();
    const button = app.querySelector('[data-act="save"]');
    button.classList.remove('is-busy');
    button.classList.add('is-done');
    button.textContent = 'Saved';
    setTimeout(() => { button.classList.remove('is-done'); button.textContent = 'Save changes'; }, 1800);
  } catch (error) {
    busy = false;
    app.querySelector('[data-act="save"]')?.classList.remove('is-busy');
    if (error.status === 401) return signinScreen('You were signed out. Sign in again, then save.');
    say('is-error', esc(error.message));
  }
}

boot();
