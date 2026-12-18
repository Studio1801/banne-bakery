// This adapter is bundled only into the self-contained browser demo.
const DEMO_KEY = 'banne-standalone-v1';
const DEMO_SESSION = DEMO_KEY + '-owner';

function demoRead() {
  return JSON.parse(localStorage.getItem(DEMO_KEY)) || {
    published: seed, draft: null, revision: 0, orders: [], photos: {}
  };
}

function demoWrite(state) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(state));
}

function demoError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

window.banneDemoAsset = (path) => {
  if (path.startsWith('/api/photo?id=')) return demoRead().photos[path] || '';
  return bundledAssets[path] || path;
};

window.banneDemoRequest = async (target, payload) => {
  const [action, query] = target.split('?');
  const session = sessionStorage.getItem(DEMO_SESSION) === 'yes';
  if (action === 'login') {
    if (payload.password !== 'banne-demo') throw demoError('That password did not match.', 401);
    sessionStorage.setItem(DEMO_SESSION, 'yes');
    return { ok: true };
  }
  if (action === 'logout') {
    sessionStorage.removeItem(DEMO_SESSION);
    return { ok: true };
  }
  const { published, draft, revision, orders, photos } = demoRead();
  const state = { published, draft, revision, orders, photos };
  if (action === 'content') {
    const isDraft = query === 'draft=1';
    if (isDraft && !session) throw demoError('Sign in to preview this draft.', 401);
    return { content: isDraft && draft ? draft : published, mode: 'demo' };
  }
  if (action === 'order') {
    const previous = orders.find((order) => order.token === payload.token);
    if (previous) return previous;
    const details = newOrder(payload, published);
    const order = { ...details, token: payload.token, demo: true, notification: 'demo',
      reference: 'BA-' + newToken().slice(0, 8).toUpperCase() };
    order.demoEmail = [
      'Pickup order ' + order.reference, dateLabel(order.date) + ' at ' + timeLabel(order.time),
      order.name + ' / ' + order.phone,
      ...order.items.map((item) => item.quantity + ' × ' + item.name),
      'Pay at pickup', order.notes
    ].join('\n');
    state.orders = [order, ...orders].slice(0, 100);
    demoWrite(state);
    return order;
  }
  if (!session) throw demoError('Sign in to view the owner page.', 401);
  if (action === 'editor') return { published, draft, revision };
  if (action === 'orders') return { orders };
  if (action === 'upload') {
    const src = '/api/photo?id=' + newToken();
    state.photos[src] = 'data:image/webp;base64,' + payload.base64;
    demoWrite(state);
    return { src };
  }
  if (payload.revision !== revision) throw demoError('Another tab saved changes. Reopen the editor and try again.', 409);
  if (action === 'draft') state.draft = validateDraft(payload.content);
  if (action === 'publish') {
    if (!state.draft) throw demoError('Save and preview a draft before publishing.', 409);
    state.published = state.draft;
    state.draft = null;
  }
  if (action === 'discard') state.draft = null;
  state.revision += 1;
  demoWrite(state);
  return { published: state.published, draft: state.draft, revision: state.revision };
};
