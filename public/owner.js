import { groups } from './seed.js';
import { dateLabel, dayNames, money, timeLabel, weekdays } from './rules.js';

export function mountOwner(main, { request, url, esc, asset, portable }) {
  let state;
  let working;
  let dirty = false;
  let view = 'editor';
  let orders = [];
  let orderError = '';
  let saving = false;

  const shell = (title, body) => '<div class="page-width subpage owner-page"><header class="page-heading"><h1>' +
    title + '</h1></header>' + body + '</div>';

  function report(message) {
    const output = main.querySelector('#owner-status');
    if (output) output.textContent = message;
  }

  async function open() {
    try {
      state = await request('editor');
      working = structuredClone(state.draft || state.published);
      render();
    } catch (error) {
      main.innerHTML = shell('Bakery owner', '<form id="login" class="owner-login"><p>Sign in to edit the site or review orders.</p>' +
        (portable || ['localhost', '127.0.0.1'].includes(location.hostname) ? '<p class="notice">Demo password <code>banne-demo</code></p>' : '') +
        '<label>Password<input name="password" type="password" required autocomplete="current-password"></label>' +
        '<p id="owner-status" class="form-status" role="status"></p><button class="button" type="submit">Sign in</button></form>');
      if (error.status !== 401) report(error.message);
      main.querySelector('#login').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const submit = form.querySelector('button');
        submit.disabled = true;
        try {
          await request('login', { password: form.elements.password.value });
          await open();
        } catch (failure) {
          report(failure.message);
          submit.disabled = false;
        }
      });
    }
  }

  function photoField(photo, key, action = '') {
    return '<div class="photo-field"><div>' + (photo ? '<img src="' + esc(asset(photo.src)) + '" alt="' + esc(photo.alt) + '">' : '<span class="muted">Photo missing</span>') +
      '</div><div class="photo-actions"><label>Photo description<input maxlength="160" data-alt="' + esc(key) + '" value="' +
      esc(photo?.alt || '') + '"' + (photo ? '' : ' disabled') + '></label><label class="file-label">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="' +
      esc(key) + '"></label>' + action + '</div></div>';
  }

  function hourField(label, key, span) {
    return '<div class="edit-hours-row" data-day="' + key + '"><strong>' + esc(label) +
      '</strong><label class="check"><input type="checkbox" data-open="' + key + '"' + (span ? ' checked' : '') + '> Open</label>' +
      '<label>Opens<input type="time" data-time="' + key + ':0" value="' + esc(span?.[0] || '08:00') + '"' +
      (span ? '' : ' disabled') + '></label><label>Closes<input type="time" data-time="' + key + ':1" value="' +
      esc(span?.[1] || '14:00') + '"' + (span ? '' : ' disabled') + '></label>' +
      (key.length > 1 ? '<button type="button" class="link-button" data-delete-date="' + key + '">Remove</button>' : '') + '</div>';
  }

  function textFields() {
    return [['title', 'Home headline', 90], ['intro', 'Home introduction', 160], ['featureTitle', 'Bread feature title', 90],
      ['featureText', 'Bread feature text', 350], ['visitTitle', 'Visit headline', 90]]
      .map(([key, label, limit]) => '<label>' + label + '<textarea rows="' + (key === 'title' || key === 'featureText' ? 2 : 1) +
      '" maxlength="' + limit + '" data-copy="' + key + '">' + esc(working[key]) + '</textarea></label>').join('');
  }

  function photos() {
    return '<h3>Homepage photo sequence</h3><p>The first photo is the hero. Upload JPEG, PNG, or WebP.</p>' + working.photos.map((photo, index) =>
      photoField(photo, 'hero:' + index, '<div class="button-row"><button type="button" class="secondary" data-move="' + index + ':-1"' + (index ? '' : ' disabled') +
      '>Move up</button><button type="button" class="secondary" data-move="' + index + ':1"' + (index < working.photos.length - 1 ? '' : ' disabled') +
      '>Move down</button><button type="button" class="link-button" data-remove-photo="' + index + '"' + (working.photos.length > 1 ? '' : ' disabled') +
      '>Remove</button></div>')).join('') + (working.photos.length < 8 ?
      '<label class="file-label add-photo">Add a homepage photo<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="new"></label>' : '') +
      '<h3>Bread feature photo</h3>' + photoField(working.featurePhoto, 'featurePhoto') +
      '<h3>Visit page photo</h3>' + photoField(working.visitPhoto, 'visitPhoto');
  }

  function inventory() {
    return groups.map((group) => '<details class="editor-group"><summary>' + esc(group.name) + '</summary>' +
      working.items.filter((item) => item.group === group.id).map((item) => '<details class="editor-item"><summary>' + esc(item.name) +
      (item.soldOut ? ' · Sold out' : '') + '</summary><div class="form-pair"><label>Name<input data-name="' + item.id + '" value="' +
      esc(item.name) + '" maxlength="90"></label><label>Price in USD<input data-price="' + item.id +
      '" type="number" min="0" max="1000" step="0.01" placeholder="Price to confirm" value="' +
      (item.cents === null ? '' : (item.cents / 100).toFixed(2)) + '"></label></div><label class="check"><input type="checkbox" data-sold="' +
      item.id + '"' + (item.soldOut ? ' checked' : '') + '> Sold out</label>' + photoField(item.photo, 'item:' + item.id) + '</details>').join('') + '</details>').join('');
  }

  function publishControls() {
    return '<div class="editor-toolbar"><span id="draft-state">' + (dirty ? 'Unsaved changes' : state.draft ? 'Draft saved' : 'Published version') + '</span>' +
      '<div class="button-row"><button class="button" type="button" data-owner="draft">Save &amp; preview</button>' +
      (state.draft ? '<a class="secondary" href="' + url('/', 'draft=1') + '">Open draft preview ↗</a><button type="button" class="secondary" data-owner="publish"' + (dirty ? ' disabled' : '') +
      '>Publish</button>' : '') + '<button type="button" class="link-button" data-owner="discard"' +
      (dirty || state.draft ? '' : ' disabled') + '>Discard</button></div></div>';
  }

  function renderEditor() {
    return '<div id="publish-controls">' + publishControls() + '</div><div class="owner-fields">' +
      '<details class="editor-section" open><summary>Website text</summary><div class="editor-body">' + textFields() + '</div></details>' +
      '<details class="editor-section"><summary>Bakery photos</summary><div class="editor-body">' + photos() + '</div></details>' +
      '<details class="editor-section"><summary>Hours</summary><div class="editor-body"><h3>Weekly hours</h3>' +
      weekdays.map((day) => hourField(dayNames[day], String(day), working.hours[day])).join('') +
      '<h3>Special hours</h3><p>Special hours take priority over the weekly schedule.</p>' +
      Object.entries(working.exceptions).sort(([a], [b]) => a.localeCompare(b)).map(([date, span]) => hourField(dateLabel(date), date, span)).join('') +
      '<div class="button-row special-add"><label>Special date<input id="special-date" type="date"></label><button class="secondary" type="button" data-owner="add-date">Add date</button></div></div></details>' +
      '<details class="editor-section"><summary>Menu &amp; sold out</summary><div class="editor-body">' + inventory() + '</div></details></div>';
  }

  function renderOrders() {
    return '<div class="button-row"><button type="button" class="secondary" data-owner="orders">Refresh orders</button></div>' +
      (orderError ? '<p class="notice">' + esc(orderError) + '</p>' : !orders.length ? '<p>No incoming orders yet.</p>' :
      '<p class="muted">Showing up to 100 recent orders.</p>' + orders.map((order) =>
      '<details class="owner-order"><summary><strong>' + esc(order.reference) + '</strong> <span>' + esc(order.name) + '</span> <span>' +
      esc(dateLabel(order.date) + ' · ' + timeLabel(order.time)) + '</span><span>' + (order.demo ? 'Demo' : order.notification === 'sent' ? 'Email sent' : 'Email pending') +
      '</span></summary><div><p>Phone ' + esc(order.phone) + '</p><ul class="bag-list">' + order.items.map((item) => '<li><span>' +
      item.quantity + ' × ' + esc(item.name) + '</span><span>' + money(item.quantity * item.cents) + '</span></li>').join('') +
      '</ul><p>Subtotal ' + money(order.subtotal) + ' · Pay at pickup</p><p>' + esc(order.notes || 'No pickup notes.') + '</p>' +
      (order.notification === 'pending' ? '<button class="secondary" type="button" data-retry="' + esc(order.token) + '">Retry email</button>' : '') +
      (order.demoEmail ? '<details><summary>View demo email</summary><pre>' + esc(order.demoEmail) + '</pre></details>' : '') + '</div></details>').join(''));
  }

  function render(message = '', restore = false) {
    const prior = restore ? [...main.querySelectorAll('.owner-fields details')].map((detail) => detail.open) : [];
    main.innerHTML = shell('Bakery owner', '<div class="owner-nav"><div class="button-row">' +
      '<button type="button" class="secondary" data-owner="editor" aria-pressed="' + (view === 'editor') + '">Site editor</button>' +
      '<button type="button" class="secondary" data-owner="orders" aria-pressed="' + (view === 'orders') + '">Incoming orders</button></div>' +
      '<button type="button" class="link-button" data-owner="logout">Sign out</button></div>' +
      '<p id="owner-status" class="form-status" role="status">' + esc(message) + '</p>' + (view === 'editor' ? renderEditor() : renderOrders()));
    if (restore) main.querySelectorAll('.owner-fields details').forEach((detail, index) => { if (prior[index]) detail.open = true; });
  }

  function markDirty() {
    if (dirty) return;
    dirty = true;
    const controls = main.querySelector('#publish-controls');
    if (controls) controls.innerHTML = publishControls();
  }

  const getItem = (id) => working.items.find((item) => item.id === id);
  const resolvePhoto = (key) => {
    const [type, id] = key.split(':');
    if (type === 'hero') return working.photos[Number(id)];
    if (type === 'item') return getItem(id).photo;
    return working[type];
  };
  const changePhoto = (key, photo) => {
    const [type, id] = key.split(':');
    if (type === 'new') working.photos.push(photo);
    else if (type === 'hero') working.photos[Number(id)] = photo;
    else if (type === 'item') getItem(id).photo = photo;
    else working[type] = photo;
  };
  const putHours = (key, value) => {
    if (key.length === 1) working.hours[Number(key)] = value;
    else working.exceptions[key] = value;
  };
  const getHours = (key) => key.length === 1 ? working.hours[Number(key)] : working.exceptions[key];

  main.addEventListener('input', (event) => {
    if (event.target.type === 'file') return;
    const { dataset, value, checked } = event.target;
    if (dataset.copy) working[dataset.copy] = value;
    else if (dataset.alt) resolvePhoto(dataset.alt).alt = value;
    else if (dataset.name) getItem(dataset.name).name = value;
    else if (dataset.price) getItem(dataset.price).cents = value === '' ? null : Math.round(Number(value) * 100);
    else if (dataset.sold) getItem(dataset.sold).soldOut = checked;
    else if (dataset.open) {
      putHours(dataset.open, checked ? ['08:00', '14:00'] : null);
      event.target.closest('[data-day]').querySelectorAll('input[type=time]').forEach((field, index) => {
        field.disabled = !checked;
        field.value = ['08:00', '14:00'][index];
      });
    } else if (dataset.time) {
      const [key, index] = dataset.time.split(':');
      getHours(key)[Number(index)] = value;
    } else return;
    markDirty();
  });

  main.addEventListener('change', async ({ target }) => {
    const key = target.dataset.photo;
    if (!key || !target.files.length || saving) return;
    saving = true;
    try {
      report('Uploading photo…');
      const base64 = await resizePhoto(target.files[0]);
      const result = await request('upload', { mime: 'image/webp', base64 });
      const previous = resolvePhoto(key);
      changePhoto(key, { src: result.src, alt: previous?.alt || (key.startsWith('item:') ? getItem(key.split(':')[1]).name : 'B’anne Bakery') });
      markDirty();
      render('Photo added to your edits.', true);
    } catch (error) { report(error.message); }
    finally { saving = false; }
  });

  async function showOrders() {
    view = 'orders';
    try { orders = (await request('orders')).orders; orderError = ''; }
    catch (error) { orderError = error.message; }
    render();
  }

  main.addEventListener('click', async (event) => {
    const button = event.target.closest('button[type=button]');
    if (!button || saving) return;
    const { owner, move, removePhoto, deleteDate, retry } = button.dataset;
    try {
      if (move) {
        const [from, direction] = move.split(':').map(Number);
        const to = from + direction;
        [working.photos[from], working.photos[to]] = [working.photos[to], working.photos[from]];
        markDirty();
        render('Photo order updated.', true);
        main.querySelector('[data-move="' + to + ':' + (to + direction < 0 || to + direction >= working.photos.length ? -direction : direction) + '"]')?.focus();
      } else if (removePhoto !== undefined) {
        working.photos.splice(Number(removePhoto), 1);
        markDirty();
        render('Photo removed from the sequence.', true);
      } else if (deleteDate) {
        delete working.exceptions[deleteDate];
        markDirty();
        render('Special date removed.', true);
      } else if (owner === 'add-date') {
        const date = main.querySelector('#special-date').value;
        if (!date) { report('Choose a special date to add.'); return; }
        if (Object.hasOwn(working.exceptions, date)) { report('That date already has special hours.'); return; }
        working.exceptions[date] = null;
        markDirty();
        render('Special date added as closed. Turn on Open to set hours.', true);
      } else if (owner === 'editor') { view = 'editor'; render(); }
      else if (owner === 'orders') { await showOrders(); }
      else if (owner === 'logout') {
        if (dirty && !window.confirm('Sign out and lose unsaved edits?')) return;
        await request('logout', {});
        location.assign(url('/owner'));
      } else if (retry) {
        await request('retry', { token: retry });
        await showOrders();
        report('Order email sent.');
      } else if (['draft', 'discard', 'publish'].includes(owner)) {
        if (owner === 'discard' && !window.confirm('Discard these edits and return to the published version?')) return;
        saving = true;
        button.disabled = true;
        if (owner === 'draft' || state.draft) {
          state = await request(owner, { revision: state.revision, ...(owner === 'draft' ? { content: working } : {}) });
        }
        working = structuredClone(state.draft || state.published);
        dirty = false;
        render(owner === 'publish' ? 'Published to this site.' : owner === 'discard' ? 'Draft discarded.' : 'Draft saved.', true);
        if (owner === 'draft') {
          main.querySelector('#publish-controls a')?.focus();
        }
      }
    } catch (error) { report(error.message); button.disabled = false; }
    finally { saving = false; }
  });

  open();
}

async function resizePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 18000000) {
    throw new Error('Choose a JPEG, PNG, or WebP photo under 18 MB.');
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This photo could not be opened.'); });
  const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encoded = canvas.toDataURL('image/webp', 0.79);
  if (!encoded.startsWith('data:image/webp;base64,')) throw new Error('Use a browser with WebP support to upload photos.');
  return encoded.split(',')[1];
}
