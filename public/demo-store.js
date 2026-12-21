// Demo mode: the editor publishes to this browser instead of a server.
// Published content lives in localStorage; uploaded photos and videos live in IndexedDB and are referenced as "idb:<id>".

const publishedKey = 'banne-demo-published';
const mediaUrls = new Map(); // id -> object URL for this page

export function readPublished() {
  try { return JSON.parse(localStorage.getItem(publishedKey) || 'null'); } catch { return null; }
}

export function writePublished(value) {
  localStorage.setItem(publishedKey, JSON.stringify(value));
}

function openMedia() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('banne-demo', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('media');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeMedia(file) {
  const id = crypto.randomUUID();
  const db = await openMedia();
  await new Promise((resolve, reject) => {
    const step = db.transaction('media', 'readwrite');
    step.objectStore('media').put(file, id);
    step.oncomplete = resolve;
    step.onerror = () => reject(step.error || new Error('This browser couldn’t store the file.'));
  });
  mediaUrls.set(id, URL.createObjectURL(file));
  return 'idb:' + id;
}

async function mediaUrl(id) {
  if (mediaUrls.has(id)) return mediaUrls.get(id);
  try {
    const db = await openMedia();
    const file = await new Promise((resolve) => {
      const request = db.transaction('media').objectStore('media').get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
    const url = file ? URL.createObjectURL(file) : '';
    mediaUrls.set(id, url);
    return url;
  } catch { return ''; }
}

// The address to show for a stored file, if it's already loaded on this page.
export const shownUrl = (src) => typeof src === 'string' && src.startsWith('idb:') ? mediaUrls.get(src.slice(4)) || '' : src;

// Loads every stored file the content refers to, then returns a copy with real addresses in place of "idb:" references.
export async function resolveMedia(value) {
  const ids = new Set();
  JSON.stringify(value, (key, item) => { if (typeof item === 'string' && item.startsWith('idb:')) ids.add(item.slice(4)); return item; });
  await Promise.all([...ids].map(mediaUrl));
  return JSON.parse(JSON.stringify(value), (key, item) => typeof item === 'string' && item.startsWith('idb:') ? shownUrl(item) : item);
}
