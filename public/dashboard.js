import { readPublished, writePublished, storeMedia, shownUrl, resolveMedia } from '/demo-store.js';

// B’anne website editor. Loads the site content, edits it in place, and saves it back in one go.
const app = document.querySelector('#app');
const tabs = [['home', 'Home page'], ['videos', 'Videos'], ['menu', 'Menu'], ['story', 'Our story'], ['events', 'Events'], ['orders', 'Catering orders'], ['reviews', 'Reviews'], ['visit', 'Visit & hours'], ['business', 'Business info']];
const editable = ['title', 'intro', 'photos', 'visitTitle', 'visitIntro', 'visitPhoto', 'visitCaption', 'hours', 'exceptions',
  'business', 'reelsTitle', 'reels', 'split', 'menu', 'menuNote', 'story', 'eventsTitle', 'eventsIntro', 'events', 'catering', 'orders', 'menuUpdated'];
const dayOrder = [1, 2, 3, 4, 5, 6, 0];
const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

let backend = null;
let open = false;
let problem = '';
let demo = false; // no server storage: publishing and uploads stay in this browser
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
  demo = !backend;
  problem = demo ? '' : result.problem || '';
  const published = demo ? readPublished() : null;
  saved = Object.fromEntries(editable.map((key) => [key, clone(published?.[key] ?? result.content[key])]));
  if (demo) await resolveMedia(saved);
  state = clone(saved);
  restoreDraft();
  if (demo) await resolveMedia(state);
  render();
  setupPreview();
  fetchReviews();
}

// ---------- Unpublished work is kept in this browser until it's published or discarded ----------

const draftKey = 'banne-editor-draft';
let draftTimer;

function restoreDraft() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch { stored = null; }
  if (!stored?.state || JSON.stringify(stored.state) === JSON.stringify(saved)) return;
  const when = new Date(stored.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const sameBase = stored.base === JSON.stringify(saved);
  if (!sameBase && !confirm('You have unpublished changes from ' + when + ', but the website was changed since then. Bring your changes back anyway?')) {
    clearDraft();
    return;
  }
  state = { ...clone(saved), ...stored.state };
  status = { kind: 'is-dirty', text: 'Your unpublished changes from ' + esc(when) + ' are back. Check the preview, then publish when ready.' };
}

function keepDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    try {
      if (dirty()) localStorage.setItem(draftKey, JSON.stringify({ state, base: JSON.stringify(saved), at: Date.now() }));
      else localStorage.removeItem(draftKey);
    } catch { /* storage unavailable: changes stay in this tab only */ }
  }, 400);
}

function clearDraft() { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } }

// ---------- Preview: the real website, showing unpublished changes ----------

const previewPages = [['home', 'Home', '/'], ['menu', 'Menu', '/menu'], ['story', 'Our story', '/story'], ['events', 'Events', '/events'], ['visit', 'Visit', '/visit']];
const pageForTab = { home: 'home', videos: 'home', menu: 'menu', story: 'story', events: 'events', orders: 'events', reviews: 'home', visit: 'visit', business: 'visit' };
const preview = { panel: null, frame: null, ready: false, page: 'home', device: 'desktop', open: false, timer: null, sent: '' };
const wide = () => matchMedia('(min-width: 1180px)').matches;

function setupPreview() {
  if (!preview.panel) {
    const panel = document.createElement('aside');
    panel.className = 'preview';
    panel.setAttribute('aria-label', 'Preview of your website');
    panel.hidden = true;
    panel.innerHTML = '<div class="preview-head"><div class="preview-title"><strong>Preview</strong><span>Only you see this until you publish.</span></div>' +
      '<div class="preview-pages" role="group" aria-label="Page">' + previewPages.map(([id, label]) =>
        '<button type="button" data-preview-page="' + id + '" aria-pressed="false">' + label + '</button>').join('') + '</div>' +
      '<div class="preview-devices" role="group" aria-label="Screen size"><button type="button" data-device="desktop" aria-pressed="true">Computer</button>' +
      '<button type="button" data-device="phone" aria-pressed="false">Phone</button></div>' +
      '<button type="button" class="quiet preview-close" data-preview-close>Close preview</button></div>' +
      '<div class="preview-stage"><div class="preview-frame"><iframe title="Website preview with your unpublished changes"></iframe></div>' +
      '<p class="preview-loading">Loading preview…</p></div>';
    document.body.append(panel);
    preview.panel = panel;
    preview.frame = panel.querySelector('iframe');
    panel.addEventListener('click', (event) => {
      const pageButton = event.target.closest('[data-preview-page]');
      const deviceButton = event.target.closest('[data-device]');
      if (pageButton) showPreviewPage(pageButton.dataset.previewPage);
      if (deviceButton) { preview.device = deviceButton.dataset.device; fitPreview(); }
      if (event.target.closest('[data-preview-close]')) togglePreview(false);
    });
    new ResizeObserver(fitPreview).observe(panel.querySelector('.preview-stage'));
    addEventListener('message', (event) => {
      if (event.origin !== location.origin || event.source !== preview.frame.contentWindow || !event.data) return;
      if (event.data.type === 'banne-preview-ready') {
        preview.ready = true;
        preview.sent = '';
        preview.focused = null;
        preview.page = event.data.page;
        sendPreview(true);
        panel.classList.add('is-ready');
        markPreviewPage();
        if (preview.wanted && preview.wanted !== preview.page) showPreviewPage(preview.wanted);
      }
      if (event.data.type === 'banne-preview-page') { preview.page = event.data.page; markPreviewPage(); }
    });
    addEventListener('resize', () => { if (preview.open) layoutPreview(); });
  }
  let remembered = null;
  try { remembered = localStorage.getItem('banne-preview-open'); } catch { remembered = null; }
  togglePreview(wide() && remembered !== '0', true);
}

function togglePreview(show = !preview.open, quiet = false) {
  preview.open = show;
  if (!quiet) { try { localStorage.setItem('banne-preview-open', show ? '1' : '0'); } catch { /* ignore */ } }
  preview.panel.hidden = !show;
  if (show) {
    if (!preview.frame.getAttribute('src')) {
      preview.device = wide() ? 'desktop' : 'phone';
      preview.wanted = pageForTab[tab];
      const path = previewPages.find(([id]) => id === preview.wanted)[2];
      preview.frame.src = path + '?preview=1';
    } else showPreviewPage(pageForTab[tab]);
    if (!still()) { preview.panel.classList.remove('is-opening'); void preview.panel.offsetWidth; preview.panel.classList.add('is-opening'); }
  }
  layoutPreview();
  const button = app.querySelector('[data-act="preview"]');
  if (button) { button.setAttribute('aria-pressed', String(show)); button.textContent = show ? 'Hide preview' : 'Preview'; }
}

function layoutPreview() {
  document.body.classList.toggle('preview-docked', preview.open && wide());
  document.body.classList.toggle('preview-full', preview.open && !wide());
  moveInk(false);
  fitPreview();
}

// The site is drawn at real size (1280 px wide on a computer, 390 px on a phone) and scaled to fit the panel.
function fitPreview() {
  if (!preview.open) return;
  const stage = preview.panel.querySelector('.preview-stage');
  const box = preview.panel.querySelector('.preview-frame');
  const room = stage.getBoundingClientRect();
  const phone = preview.device === 'phone';
  const width = phone ? 390 : 1280;
  const height = phone ? 844 : Math.max(600, room.height);
  const scale = Math.min(1, (room.width - (phone ? 32 : 0)) / width, phone ? (room.height - 32) / height : 1);
  const tall = phone ? height : room.height / scale;
  box.classList.toggle('is-phone', phone);
  box.style.width = width * scale + 'px';
  box.style.height = tall * scale + 'px';
  preview.frame.style.width = width + 'px';
  preview.frame.style.height = tall + 'px';
  preview.frame.style.transform = 'scale(' + scale + ')';
  preview.panel.querySelectorAll('[data-device]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.device === preview.device)));
}

function showPreviewPage(id) {
  preview.wanted = id;
  if (!preview.ready) return;
  const path = previewPages.find(([page]) => page === id)[2];
  preview.frame.contentWindow.postMessage({ type: 'banne-preview-go', path }, location.origin);
  preview.page = id;
  markPreviewPage();
}

function markPreviewPage() {
  preview.panel?.querySelectorAll('[data-preview-page]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.previewPage === preview.page)));
}

// Clicking into a field points the preview at that part of the page.
let focusTimer;
function pathOf(element) {
  if (!element) return null;
  if (element.dataset.path) return element.dataset.path;
  if (element.dataset.price !== undefined) return element.dataset.price;
  if (element.dataset.hour !== undefined || element.dataset.act === 'day-open') return 'hours';
  if (element.dataset.special !== undefined || element.dataset.specialTime !== undefined || element.dataset.date !== undefined || element.dataset.act === 'special-add') return 'exceptions';
  if (element.dataset.act === 'add-item') return 'menu.' + element.dataset.index;
  if (element.dataset.act === 'add-story') return 'story.sections';
  if (element.dataset.act === 'add-order-item') return 'orders.' + element.dataset.index + '.items';
  if (element.dataset.act === 'add-event') return 'events';
  return null;
}
function focusInPreview(path) {
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => {
    if (!preview.open || !preview.ready || path === preview.focused) return;
    preview.focused = path;
    preview.frame.contentWindow.postMessage({ type: 'banne-preview-focus', path, tab }, location.origin);
  }, path ? 60 : 250);
}
app.addEventListener('focusin', (event) => { const path = pathOf(event.target); if (path) focusInPreview(path); });
app.addEventListener('focusout', (event) => { if (!app.contains(event.relatedTarget) || !pathOf(event.relatedTarget)) focusInPreview(null); });

// Changes reach the preview a moment after typing stops, so it doesn't redraw on every key.
function sendPreview(now = false) {
  if (!preview.frame || !preview.ready) return;
  clearTimeout(preview.timer);
  const push = () => {
    const payload = JSON.stringify(state);
    if (payload === preview.sent) return;
    preview.sent = payload;
    preview.frame.contentWindow.postMessage({ type: 'banne-preview-content', content: state }, location.origin);
  };
  if (now) push(); else preview.timer = setTimeout(push, 350);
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

function thumb(source, tall, video, cover) {
  const src = shownUrl(source);
  const poster = shownUrl(cover);
  if (!source) return '<div class="thumb' + (tall ? ' tall' : '') + '"><div class="empty">No photo yet</div></div>';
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
    return '<p class="intro">The first page people see. Changes show in the preview right away and go live when you press Publish.</p>' +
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
    return '<p class="intro">Your menu page. Open a section to change names, prices and descriptions. Tick Sold out and the item comes off the menu until you untick it.</p>' +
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
      '<div class="row">' + textField('business.phone', 'Phone number', { type: 'tel', max: 30 }) +
      textField('business.email', 'Email address', { type: 'email', max: 120, hint: 'Shown in the footer, on the Visit page and for catering. Leave empty to hide it.' }) + '</div>' +
      textField('business.orderUrl', 'Online ordering link', { type: 'url', max: 500, hint: 'Every Order button on the site opens this link.' }) +
      textField('business.instagram', 'Instagram link', { type: 'url', max: 500 }) +
      textField('business.maps', 'Google Maps link', { type: 'url', max: 500, hint: 'Used by the Get directions button.' }) + '</section>';
  }
};

const openSections = new Set();
const openOrders = new Set();

// ---------- Events and catering orders ----------

Object.assign(views, {
  events() {
    const events = state.events;
    return '<p class="intro">The Events & catering page. Events drop off the site on their own once the date has passed.</p>' +
      '<section class="panel"><h2>Top of the page</h2>' + textField('eventsTitle', 'Page title', { max: 80 }) +
      textField('eventsIntro', 'Intro', { area: true, rows: 2, max: 300 }) + photoField('catering.photo', 'Wide photo under the intro') + '</section>' +
      '<section class="panel"><h2>Upcoming events</h2><p class="help">Pop-ups, tastings, holiday pre-orders. Each one shows with its date.</p>' +
      (events.length ? '' : '<p class="hint">No events yet. The page says so and points people to Instagram until you add one.</p>') +
      events.map((event, index) => {
        const base = 'events.' + index;
        return '<div class="item"><div class="item-head"><h3>' + esc(event.name || 'New event') + '</h3>' + listTools('events', index, events.length, 'event') + '</div>' +
          '<div class="row">' + textField(base + '.name', 'Name', { max: 100 }) + textField(base + '.date', 'Date', { type: 'date' }) + '</div>' +
          '<div class="row">' + textField(base + '.time', 'Time', { max: 60, placeholder: 'For example 10 am to 2 pm' }) +
          textField(base + '.place', 'Place', { max: 120, placeholder: 'Optional' }) + '</div>' +
          textField(base + '.text', 'Description', { area: true, rows: 2, max: 600 }) +
          textField(base + '.link', 'Link for details or tickets', { type: 'url', max: 500, placeholder: 'Optional, starts with https://' }) + '</div>';
      }).join('') +
      (events.length < 30 ? '<button type="button" class="secondary add" data-act="add-event">+ Add an event</button>' : '') + '</section>' +
      '<section class="panel"><h2>Catering</h2><p class="help">The first section under the photo. Your phone number and email are added from Business info.</p>' +
      textField('catering.title', 'Heading', { max: 80 }) + textField('catering.text', 'Text', { area: true, rows: 3, max: 600 }) + '</section>';
  },

  orders() {
    const orders = state.orders;
    return '<p class="intro">Each catering order gets its own private page. Send your client the link and they can check quantities and progress any time. ' +
      'When you change an order and publish, their page updates.</p>' +
      (orders.length ? '' : '<p class="hint">No orders yet.</p>') + orders.map(orderCard).join('') +
      (orders.length < 200 ? '<button type="button" class="secondary add" data-act="add-order">+ New order</button>' : '');
  }
});

// ---------- Google reviews ----------

const reviewState = { data: null, error: '', loading: false, fresh: new Set() };
const seenKey = 'banne-reviews-seen';
const readSeen = () => { try { return localStorage.getItem(seenKey) || ''; } catch { return ''; } };

function fetchReviews(fresh = false) {
  if (reviewState.loading) return;
  reviewState.loading = true;
  if (tab === 'reviews') rerenderView();
  api('reviews' + (fresh ? '?fresh=1' : '')).then((data) => {
    reviewState.data = data;
    reviewState.error = '';
    const seen = readSeen();
    // Reviews newer than the last visit to this tab get a New label, and the tab gets a dot until it's opened.
    reviewState.fresh = new Set((data.reviews || []).filter((review) => seen && review.time > seen).map((review) => review.time));
    app.querySelector('[data-tab="reviews"]')?.classList.toggle('has-new', reviewState.fresh.size > 0 && tab !== 'reviews');
    if (!seen && data.reviews?.length) markSeen();
  }).catch((error) => { reviewState.error = error.message; })
    .finally(() => { reviewState.loading = false; if (tab === 'reviews') { rerenderView(); markSeen(); } });
}

function markSeen() {
  const newest = reviewState.data?.reviews?.[0]?.time;
  if (newest) { try { localStorage.setItem(seenKey, newest); } catch { /* ignore */ } }
  app.querySelector('[data-tab="reviews"]')?.classList.remove('has-new');
}

// Google is checked again every few minutes while the editor is open.
setInterval(() => { if (state && reviewState.data?.mode === 'live' && !document.hidden) fetchReviews(); }, 5 * 60000);

const starRow = (rating) => '<span class="stars" role="img" aria-label="' + rating + ' out of 5 stars">' +
  [1, 2, 3, 4, 5].map((n) => '<span' + (n <= Math.round(rating) ? ' class="on"' : '') + '>★</span>').join('') + '</span>';

function ago(stamp) {
  const minutes = Math.round((Date.now() - Date.parse(stamp)) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes + ' min ago';
  const at = new Date(stamp);
  return at.toDateString() === new Date().toDateString() ? at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : at.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

// Owner replies. This is a demo: replies are kept in this browser and aren't sent to Google.
const replyKey = 'banne-demo-replies';
const readReplies = () => { try { return JSON.parse(localStorage.getItem(replyKey) || '{}'); } catch { return {}; } };
function writeReplies(replies) { try { localStorage.setItem(replyKey, JSON.stringify(replies)); } catch { /* ignore */ } }
Object.assign(reviewState, { filter: 'all', open: new Set(), drafts: {} });

function reviewCard(review, replies) {
  const reply = replies[review.id];
  const open = reviewState.open.has(review.id);
  const id = 'reply-' + review.id.replace(/[^\w-]/g, '');
  const form = '<div class="reply-form"><label for="' + id + '" class="visually-hidden">Reply to ' + esc(review.author) + '</label>' +
    '<textarea id="' + id + '" rows="3" maxlength="4000" data-reply-draft="' + esc(review.id) + '" placeholder="Thank them, answer a question, or say what you’re changing.">' +
    esc(reviewState.drafts[review.id] ?? reply?.comment ?? '') + '</textarea><div class="media-actions">' +
    '<button type="button" class="primary" data-act="reply-post" data-review="' + esc(review.id) + '">' + (reply ? 'Save reply' : 'Post reply') + '</button>' +
    '<button type="button" class="quiet" data-act="reply-cancel" data-review="' + esc(review.id) + '">Cancel</button>' +
    '<span class="spacer"></span><small class="hint">Shown publicly under their review, signed as the owner.</small></div></div>';
  const shown = reply && !open ? '<div class="reply"><div class="reply-head"><strong>Your reply</strong><span class="when">' + esc(ago(reply.at)) + '</span></div><p>' + esc(reply.comment) + '</p>' +
    '<div class="media-actions"><button type="button" class="quiet" data-act="reply-open" data-review="' + esc(review.id) + '">Edit</button>' +
    '<button type="button" class="quiet danger" data-act="reply-delete" data-review="' + esc(review.id) + '">Delete reply</button></div></div>' : '';
  return '<article class="review" data-review-card="' + esc(review.id) + '"><header><strong>' + esc(review.author) + '</strong>' + starRow(review.rating) +
    '<span class="when">' + esc(review.when) + '</span>' + (reviewState.fresh.has(review.time) ? '<span class="pill">New</span>' : '') +
    (reply ? '' : '<span class="pill is-received">Needs a reply</span>') + '</header>' +
    (review.text ? '<p>' + esc(review.text) + '</p>' : '<p class="hint">Rating only, no written review.</p>') +
    (open ? form : shown || '<button type="button" class="secondary reply-start" data-act="reply-open" data-review="' + esc(review.id) + '">Reply</button>') + '</article>';
}

views.reviews = function reviewsView() {
  const { data, error, loading } = reviewState;
  if (!data && !error && !loading) setTimeout(() => fetchReviews());
  const intro = '<p class="intro">What people are saying about B’anne on Google, and your replies to them.</p>';
  if (!data) return intro + (error ? '<div class="notice" role="alert"><strong>Reviews didn’t load.</strong> ' + esc(error) + '</div>' : '<p class="hint">Checking Google…</p>');
  const live = data.mode === 'live';
  const total = data.count || 0;
  const replies = readReplies();
  const list = (data.reviews || []).map((review) => ({ ...review, id: review.id || review.time + review.author }));
  const waiting = list.filter((review) => !replies[review.id]).length;
  const shown = reviewState.filter === 'open' ? list.filter((review) => !replies[review.id]) : list;
  return intro +
    '<div class="notice is-demo"><strong>Demo.</strong> ' + (live ? '' : 'Reviews are from B’anne’s Google listing on ' +
      esc(new Date(data.takenAt + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })) + '. ') +
      'Replies are saved in this browser and aren’t sent to Google yet. Connected to B’anne’s Google Business Profile, they’d post under each review.</div>' +
    (data.warning ? '<div class="notice" role="status">' + esc(data.warning) + '</div>' : '') +
    '<section class="panel review-summary"><div class="score"><strong>' + (data.rating ?? '–') + '</strong><div>' + starRow(data.rating || 0) +
    '<span>' + total + ' review' + (total === 1 ? '' : 's') + ' on Google</span></div></div>' +
    (data.breakdown ? '<div class="bars">' + [5, 4, 3, 2, 1].map((n) => '<div class="bar"><span>' + n + ' ★</span><progress max="' + total + '" value="' + data.breakdown[n] + '" aria-label="' + n + ' stars"></progress><span>' + data.breakdown[n] + '</span></div>').join('') + '</div>' : '') +
    '<div class="media-actions review-actions"><a class="secondary" href="' + esc(data.mapsUrl) + '" target="_blank" rel="noopener">Open on Google Maps ↗</a>' +
    (data.writeUrl ? '<button type="button" class="secondary" data-act="copy-review-link" data-link="' + esc(data.writeUrl) + '">Copy review link</button>' : '') +
    '<span class="spacer"></span>' + (live ? '<span class="checked">' + (loading ? 'Checking…' : 'Checked ' + ago(data.checkedAt)) + '</span>' +
      '<button type="button" class="quiet" data-act="reviews-refresh"' + (loading ? ' disabled' : '') + '>Check now</button>' : '') + '</div></section>' +
    '<section class="panel"><div class="item-head"><h2>Newest reviews</h2><div class="steps" role="group" aria-label="Show">' +
      '<button type="button" data-act="reviews-filter" data-value="all" aria-pressed="' + (reviewState.filter === 'all') + '">All</button>' +
      '<button type="button" data-act="reviews-filter" data-value="open" aria-pressed="' + (reviewState.filter === 'open') + '">Needs a reply (' + waiting + ')</button></div></div>' +
    (shown.length ? shown.map((review) => reviewCard(review, replies)).join('') : '<p class="hint">Every review here has a reply. Nice.</p>') +
    '<p class="help review-more">' + (total > list.length ? 'Showing the newest ' + list.length + ' of ' + total + '. ' : '') + '<a href="' + esc(data.mapsUrl) + '" target="_blank" rel="noopener">See every review on Google Maps ↗</a></p></section>';
};

const orderSteps = (fulfilment) => [['received', 'Received'], ['confirmed', 'Confirmed'], ['baking', 'Baking'],
  ['ready', fulfilment === 'delivery' ? 'Out for delivery' : 'Ready for pickup'], ['done', fulfilment === 'delivery' ? 'Delivered' : 'Picked up']];
const orderLink = (code) => location.origin + '/order-status?code=' + code;
const shortDate = (date) => date ? new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : 'No date';

function orderCard(order, index) {
  const base = 'orders.' + index;
  const steps = orderSteps(order.fulfilment);
  const total = order.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const published = (saved.orders || []).some((entry) => entry.code === order.code);
  const id = 'f-' + base.replace('.', '-');
  return '<details class="section-card order-card"' + (openOrders.has(index) ? ' open' : '') + ' data-order="' + index + '"><summary><strong>' + esc(order.event || 'New order') + '</strong>' +
    '<span>' + shortDate(order.date) + ', ' + total + ' item' + (total === 1 ? '' : 's') + '</span><span class="pill is-' + order.status + '">' + steps.find(([key]) => key === order.status)[1] + '</span></summary>' +
    '<div class="section-body">' +
    '<div class="field"><span class="label" id="' + id + '-status">Where the order is</span><div class="steps" role="group" aria-labelledby="' + id + '-status">' +
    steps.map(([key, label]) => '<button type="button" data-act="order-status" data-path="' + base + '.status" data-value="' + key + '" aria-pressed="' + (order.status === key) + '">' + label + '</button>').join('') + '</div></div>' +
    textField(base + '.note', 'Message to your client', { area: true, rows: 3, max: 800, hint: 'Shown on their order page with the time you last changed the order.' }) +
    '<div class="row">' + textField(base + '.event', 'Order name', { max: 100, hint: 'The title of their page, like “Tanaka wedding”.' }) + textField(base + '.client', 'Client name', { max: 100 }) + '</div>' +
    '<div class="row">' + textField(base + '.date', 'Date', { type: 'date' }) + textField(base + '.time', 'Time', { type: 'time' }) + '</div>' +
    '<div class="row"><div class="field"><label for="' + id + '-fulfilment"><span>Pickup or delivery</span></label><select id="' + id + '-fulfilment" data-path="' + base + '.fulfilment">' +
    '<option value="pickup"' + (order.fulfilment === 'pickup' ? ' selected' : '') + '>Pickup at the bakery</option><option value="delivery"' + (order.fulfilment === 'delivery' ? ' selected' : '') + '>Delivery</option></select></div>' +
    (order.fulfilment === 'delivery' ? textField(base + '.place', 'Delivery address', { max: 200 }) : '') + '</div>' +
    '<div class="field"><span class="label">Items</span><div class="order-items">' + order.items.map((item, row) =>
      '<div class="order-item"><input type="number" min="1" max="10000" inputmode="numeric" aria-label="How many" data-number data-path="' + base + '.items.' + row + '.qty" value="' + esc(item.qty) + '">' +
      '<input type="text" aria-label="Item" placeholder="Item name" maxlength="100" data-path="' + base + '.items.' + row + '.name" value="' + esc(item.name) + '">' +
      '<button type="button" class="quiet danger" data-act="remove" data-path="' + base + '.items" data-index="' + row + '">Remove</button></div>').join('') +
    '</div><div class="media-actions"><button type="button" class="secondary" data-act="add-order-item" data-index="' + index + '">+ Add an item</button>' +
    '<span class="order-total">' + total + ' item' + (total === 1 ? '' : 's') + ' in total</span></div></div>' +
    '<div class="field order-link"><label for="' + id + '-link"><span>Private link for your client</span></label><div class="link-row">' +
    '<input type="text" id="' + id + '-link" readonly value="' + esc(orderLink(order.code)) + '">' +
    '<button type="button" class="secondary" data-act="copy-link" data-code="' + esc(order.code) + '">Copy link</button>' +
    '<a class="quiet" href="' + esc(orderLink(order.code)) + '" target="_blank" rel="noopener">Open ↗</a></div>' +
    '<small>' + (published ? 'Anyone with this link can see this order, so share it only with your client.' : 'The link starts working once you publish.') +
    (demo && order.code !== 'EXAMPLE' ? ' In demo mode it opens in this browser only.' : '') + '</small></div>' +
    '<div class="media-actions"><span class="spacer"></span><button type="button" class="quiet danger" data-act="remove" data-path="orders" data-index="' + index + '">Delete order</button></div>' +
    '</div></details>';
}

function newCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => letters[byte % letters.length]).join('');
  while (state.orders.some((entry) => entry.code === code));
  return code;
}

const isoDay = (offset) => { const day = new Date(Date.now() + offset * 86400000); return new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

function menuRow(section, row, count) {
  const item = state.menu[section].items[row];
  const base = 'menu.' + section + '.items.' + row;
  const price = item.cents === null ? '' : (item.cents / 100).toFixed(2);
  return '<div class="menu-row' + (item.soldOut ? ' is-sold' : '') + '"><div class="names">' +
    '<input type="text" aria-label="Item name" placeholder="Item name" maxlength="90" data-path="' + base + '.name" value="' + esc(item.name) + '">' +
    '<input type="text" class="note" aria-label="Description for ' + esc(item.name) + '" placeholder="Description (optional)" maxlength="300" data-path="' + base + '.note" value="' + esc(item.note) + '"></div>' +
    '<div class="price"><input type="text" inputmode="decimal" aria-label="Price for ' + esc(item.name) + '" placeholder="Ask" data-price="' + base + '" value="' + price + '"' +
    (invalid.has(base) ? ' class="is-invalid"' : '') + '></div>' +
    '<label class="check"><input type="checkbox" data-act="sold" data-path="' + base + '.soldOut"' + (item.soldOut ? ' checked' : '') + ' title="Hides this item from the menu until you untick it"> Sold out</label>' +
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
    (demo ? '<div class="notice is-demo"><strong>Demo mode.</strong> Publishing saves your changes in this browser, so the website shows them here. Other people still see the original site.</div>' : '') +
    (problem ? '<div class="notice" role="alert"><strong>Publishing is paused.</strong> The website’s storage can’t be reached right now, so changes can’t go live yet. You can still edit and preview; your edits are kept in this browser.</div>' : '') +
    '<main id="view">' + views[tab]() + '</main>' +
    '<div class="savebar"><div class="savebar-row"><p class="status" role="status" aria-live="polite"></p>' +
    '<button type="button" class="quiet" data-act="undo">Discard changes</button>' +
    '<button type="button" class="secondary" data-act="preview" aria-pressed="' + preview.open + '">' + (preview.open ? 'Hide preview' : 'Preview') + '</button>' +
    '<button type="button" class="primary" data-act="save">Publish changes</button></div></div>' +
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
  const text = status.text || (problem ? 'Publishing is paused while storage is unavailable. Your edits are kept in this browser.' :
    changed ? 'Unpublished changes. Check the preview, then publish when ready.' : demo ? 'No unpublished changes.' : 'Everything is published and live.');
  const kind = status.kind || (changed ? 'is-dirty' : '');
  if (bar.innerHTML !== text) {
    bar.innerHTML = text;
    if (!still()) { bar.classList.remove('is-fresh'); void bar.offsetWidth; }
    bar.className = 'status ' + kind + (still() ? '' : ' is-fresh');
  } else bar.className = 'status ' + kind + (bar.classList.contains('is-fresh') ? ' is-fresh' : '');
  app.querySelector('[data-act="save"]').disabled = busy || !changed || Boolean(problem);
  app.querySelector('[data-act="undo"]').hidden = !changed || busy;
  sendPreview();
  keepDraft();
}

function say(kind, text) { status = { kind, text }; updateBar(); }

// ---------- Editing ----------

app.addEventListener('input', (event) => {
  const target = event.target;
  if (target.dataset.replyDraft !== undefined) { reviewState.drafts[target.dataset.replyDraft] = target.value; return; }
  if (!state) return;
  if (target.dataset.path && target.dataset.number !== undefined) setAt(target.dataset.path, target.value === '' ? 0 : Math.max(0, Math.round(Number(target.value)) || 0));
  else if (target.dataset.path && target.type !== 'checkbox') setAt(target.dataset.path, target.value);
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
  stampOrder(target.dataset.path || '');
  if (target.tagName === 'SELECT') { rerenderView(); return; }
  if (target.dataset.number !== undefined) refreshOrderTotals(target.closest('[data-order]'));
  updateBar();
});

// Changing an order records when, so the client sees how fresh their page is.
function stampOrder(path) {
  const match = /^orders\.(\d+)\./.exec(path);
  if (match && state.orders[match[1]]) state.orders[match[1]].updated = new Date().toISOString();
}

function refreshOrderTotals(card) {
  if (!card) return;
  const order = state.orders[card.dataset.order];
  const total = order.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const words = total + ' item' + (total === 1 ? '' : 's');
  card.querySelector('.order-total').textContent = words + ' in total';
  card.querySelector('summary > span').textContent = shortDate(order.date) + ', ' + words;
}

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
  if (card.open) { openSections.add(index); focusInPreview('menu.' + index); } else openSections.delete(index);
}, true);
app.addEventListener('toggle', (event) => {
  const card = event.target.closest?.('[data-order]');
  if (!card) return;
  const index = Number(card.dataset.order);
  if (card.open) { openOrders.add(index); focusInPreview('orders.' + index); } else openOrders.delete(index);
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
    if (preview.open) showPreviewPage(pageForTab[tab]);
    if (tab === 'reviews') markSeen();
    return;
  }
  if (act === 'preview') return togglePreview();
  if (act === 'save') return save();
  if (act === 'undo') {
    if (!confirm('Throw away all unpublished changes? The website stays as it is now.')) return;
    state = clone(saved); invalid.clear(); clearDraft(); render(); return;
  }
  if (act === 'signout') {
    if (dirty() && !confirm('You have unpublished changes. They stay saved in this browser. Sign out anyway?')) return;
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
    if (path === 'orders' && !confirm('Delete the order “' + (list[index].event || 'untitled') + '”? Its private page stops working once you publish.')) return;
    if (path === 'menu' && !confirm('Remove the whole “' + (list[index].title || 'untitled') + '” section and its ' + list[index].items.length + ' items?')) return;
    if (path === 'photos' && list.length === 1) return say('is-error', 'Keep at least one slideshow photo.');
    await leave(control.closest('.order-item, .menu-row, .section-card, .item'));
    list.splice(index, 1);
    stampOrder(path + '.');
    if (path === 'menu') openSections.clear();
    if (path === 'orders') openOrders.clear();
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
  if (act === 'order-status') { setAt(path, control.dataset.value); stampOrder(path); }
  if (act === 'add-order-item') {
    state.orders[index].items.push({ qty: 1, name: '' });
    stampOrder('orders.' + index + '.');
    openOrders.add(index);
    rerenderView();
    const rows = app.querySelectorAll('[data-order="' + index + '"] .order-item');
    enter(rows[rows.length - 1]);
    rows[rows.length - 1]?.querySelector('input[type=text]')?.focus();
    return;
  }
  if (act === 'add-order') {
    state.orders.push({ code: newCode(), event: '', client: '', date: isoDay(14), time: '', fulfilment: 'pickup', place: '', status: 'received',
      note: '', updated: new Date().toISOString(), items: [{ qty: 1, name: '' }] });
    const index = state.orders.length - 1;
    openOrders.add(index);
    rerenderView();
    const card = app.querySelector('[data-order="' + index + '"]');
    enter(card);
    card?.querySelector('[data-path$=".event"]')?.focus();
    return;
  }
  if (act === 'add-event') {
    state.events.push({ name: '', date: isoDay(7), time: '', place: '', text: '', link: '' });
    rerenderView();
    const items = app.querySelectorAll('#view .panel:nth-of-type(2) .item');
    enter(items[items.length - 1]);
    items[items.length - 1]?.querySelector('input')?.focus();
    return;
  }
  if (act === 'reviews-refresh') return fetchReviews(true);
  if (act === 'reviews-filter') { reviewState.filter = control.dataset.value; return rerenderView(); }
  if (act.startsWith('reply-')) {
    const key = control.dataset.review;
    const replies = readReplies();
    if (act === 'reply-open') { reviewState.open.add(key); rerenderView(); app.querySelector('[data-reply-draft="' + CSS.escape(key) + '"]')?.focus(); return; }
    if (act === 'reply-cancel') { reviewState.open.delete(key); delete reviewState.drafts[key]; return rerenderView(); }
    if (act === 'reply-delete') {
      if (!confirm('Delete your reply? It comes off Google too.')) return;
      delete replies[key]; writeReplies(replies); rerenderView(); return say('', 'Reply deleted.');
    }
    if (act === 'reply-post') {
      const text = (reviewState.drafts[key] ?? replies[key]?.comment ?? '').trim();
      if (!text) { app.querySelector('[data-reply-draft="' + CSS.escape(key) + '"]')?.focus(); return say('is-error', 'Write a reply first.'); }
      control.disabled = true;
      control.classList.add('is-busy');
      await new Promise((resolve) => setTimeout(resolve, still() ? 0 : 500));
      replies[key] = { comment: text, at: new Date().toISOString() };
      writeReplies(replies);
      reviewState.open.delete(key); delete reviewState.drafts[key];
      rerenderView();
      enter(app.querySelector('[data-review-card="' + CSS.escape(key) + '"] .reply'));
      return say('is-ok', 'Reply posted. In the demo it’s saved in this browser.');
    }
  }
  if (act === 'copy-review-link') {
    try { await navigator.clipboard.writeText(control.dataset.link); control.textContent = 'Copied'; setTimeout(() => { if (control.isConnected) control.textContent = 'Copy review link'; }, 1600); }
    catch { say('', 'Copy this link: ' + esc(control.dataset.link)); }
    return;
  }
  if (act === 'copy-link') {
    const link = orderLink(control.dataset.code);
    try { await navigator.clipboard.writeText(link); }
    catch { const input = control.parentElement.querySelector('input'); input.focus(); input.select(); return say('', 'Press Ctrl+C or Cmd+C to copy the selected link.'); }
    control.textContent = 'Copied';
    setTimeout(() => { if (control.isConnected) control.textContent = 'Copy link'; }, 1600);
    return;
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

// Unpublished edits are kept in this browser, so only an upload in progress needs a warning before leaving.
addEventListener('beforeunload', (event) => { if (uploading.size) { event.preventDefault(); event.returnValue = ''; } });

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
    say('is-dirty', 'Uploaded and showing in the preview. Press Publish changes to put it on the website.');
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
  if (demo) {
    show(60);
    const ref = await storeMedia(file);
    show(100);
    return ref;
  }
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

// Demo mode: the published copy is kept in this browser, and this browser's view of the site shows it.
function publishHere() {
  try { writePublished(state); }
  catch { throw new Error('This browser is out of space for the demo. Remove a photo or video and try again.'); }
  return { content: state };
}

async function save() {
  if (uploading.size) return say('is-error', 'Wait for the upload to finish, then publish.');
  if (invalid.size) return say('is-error', 'One of the prices isn’t a number. Use something like 4.50, or leave it empty.');
  const missing = state.menu.flatMap((section) => section.items).some((item) => !item.name.trim());
  if (missing) return say('is-error', 'A menu item has no name. Add one or remove the item.');
  if (state.events.some((event) => !event.name.trim() || !event.date)) return say('is-error', 'An event needs a name and a date. Add them or remove the event.');
  if (state.events.some((event) => event.link.trim() && !/^https:\/\//.test(event.link.trim()))) return say('is-error', 'Event links need to start with https://');
  const order = state.orders.find((entry) => !entry.event.trim() || !entry.date);
  if (order) return say('is-error', 'Every catering order needs a name and a date. Check “' + esc(order.event || 'New order') + '”.');
  const items = state.orders.find((entry) => entry.items.some((item) => !item.name.trim() || !(item.qty >= 1)));
  if (items) return say('is-error', 'An item in “' + esc(items.event) + '” is missing its name or how many. Fill it in or remove it.');
  // The menu page shows when the menu last changed, so customers know it's current.
  if (JSON.stringify(state.menu) !== JSON.stringify(saved.menu)) state.menuUpdated = new Date().toISOString();
  busy = true;
  app.querySelector('[data-act="save"]').classList.add('is-busy');
  say('', 'Publishing…');
  try {
    const result = demo ? publishHere() : await api('save', { content: state });
    saved = Object.fromEntries(editable.map((key) => [key, clone(result.content[key])]));
    state = clone(saved);
    clearDraft();
    busy = false;
    status = { kind: 'is-ok', text: (demo ? 'Published in this browser. ' : 'Published. Your changes are live. ') + '<a href="/" target="_blank" rel="noopener">View website ↗</a>' };
    rerenderView();
    const button = app.querySelector('[data-act="save"]');
    button.classList.remove('is-busy');
    button.classList.add('is-done');
    button.textContent = 'Published';
    setTimeout(() => { button.classList.remove('is-done'); button.textContent = 'Publish changes'; }, 1800);
  } catch (error) {
    busy = false;
    app.querySelector('[data-act="save"]')?.classList.remove('is-busy');
    if (error.status === 401) return signinScreen('You were signed out. Sign in again, then publish. Your changes are kept.');
    say('is-error', esc(error.message));
  }
}

boot();
