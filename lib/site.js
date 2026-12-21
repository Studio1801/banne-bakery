// Editable site content for the /dashboard editor.
// Saved as one JSON file in Vercel Blob (or under .banne-data locally) and merged over the seed defaults.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { seed } from '../public/seed.js';
import { validDate, validTime } from '../public/rules.js';
import * as storage from './storage.js';

const cloud = Boolean(process.env.VERCEL);
const blobToken = process.env.BLOB_READ_WRITE_TOKEN || '';
// Where the editor publishes. 'browser' (the default on Vercel) keeps everything in the visitor's own browser for demos;
// 'blob' uses Vercel Blob; 'local' uses .banne-data when running on a computer.
const storageMode = process.env.SITE_STORAGE || (cloud ? 'browser' : 'local');
export const backend = storageMode === 'blob' && blobToken ? 'blob' : storageMode === 'local' && storage.ready ? 'local' : null;
const contentPath = 'site/content.json';
const mediaFolder = resolve(process.env.BANNE_DATA_DIR || '.banne-data', 'media');
export const editable = ['title', 'intro', 'photos', 'visitTitle', 'visitIntro', 'visitPhoto', 'visitCaption', 'hours', 'exceptions',
  'business', 'reelsTitle', 'reels', 'split', 'menu', 'menuNote', 'story', 'eventsTitle', 'eventsIntro', 'events', 'catering', 'orders', 'menuUpdated'];

let cached = null; // { value, at, ok }
export let storageProblem = '';

async function blob() { return import('@vercel/blob'); }

// Public pages read through the storage CDN and keep the result for a minute; the editor reads fresh.
// If storage can't be reached, the built-in defaults are used so the site and editor still load.
export async function loadSite({ fresh = false } = {}) {
  if (!fresh && cached && Date.now() - cached.at < 60000) return cached.value;
  let saved = null;
  try {
    if (backend === 'blob') {
      const { get } = await blob();
      try {
        const result = await get(contentPath, fresh ? { access: 'public', useCache: false } : { access: 'public' });
        if (result?.statusCode === 200) saved = JSON.parse(await new Response(result.stream).text());
      } catch (error) {
        if (!/not.?found/i.test(error.name + ' ' + error.message)) throw error;
      }
    } else if (backend === 'local') saved = (await storage.get('site-content')).value;
    storageProblem = '';
  } catch (error) {
    console.error('Site content unavailable:', error.message);
    storageProblem = error.message || 'Storage is unavailable.';
    if (cached?.ok) return cached.value;
    return merge(null);
  }
  const value = merge(saved);
  cached = { value, at: Date.now(), ok: true };
  return value;
}

export async function saveSite(input) {
  const clean = validateSite(input);
  if (backend === 'blob') {
    const { put } = await blob();
    await put(contentPath, JSON.stringify(clean), {
      access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60
    });
  } else if (backend === 'local') await storage.put('site-content', clean);
  else throw new Error('Storage is not set up yet.');
  const value = merge(clean);
  cached = { value, at: Date.now(), ok: true };
  storageProblem = '';
  return value;
}

// The public site never receives the order list; a client looks up one order by its code.
export function publicContent(content) {
  const { orders, ...rest } = content;
  return rest;
}

export async function findOrder(code) {
  if (typeof code !== 'string' || !/^[A-Z0-9]{6,12}$/.test(code)) return null;
  const content = await loadSite();
  return (content.orders || []).find((entry) => entry.code === code) || null;
}

export async function resetSite() {
  return saveSite(Object.fromEntries(editable.map((key) => [key, seed[key]])));
}

function merge(saved) {
  const value = { ...seed };
  if (saved && typeof saved === 'object') for (const key of editable) if (saved[key] !== undefined) value[key] = saved[key];
  return value;
}

// Uploaded media: Blob client uploads in the cloud, files under .banne-data when running locally.
export const mediaTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];

export async function uploadToken(request, body) {
  const { handleUpload } = await import('@vercel/blob/client');
  return handleUpload({
    body, request,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^media\/[a-z0-9-]{1,60}\.(jpe?g|png|webp|mp4|mov|webm)$/i.test(pathname)) throw new Error('That file name is not allowed.');
      return { allowedContentTypes: mediaTypes, maximumSizeInBytes: 200 * 1024 * 1024, addRandomSuffix: true };
    }
  });
}

export async function saveLocalMedia(mime, base64) {
  if (cloud) throw new Error('Local uploads are only for development.');
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[mime];
  if (!extension || typeof base64 !== 'string') throw new Error('Choose a photo or video file.');
  const name = crypto.randomUUID() + '.' + extension;
  await mkdir(mediaFolder, { recursive: true });
  await writeFile(join(mediaFolder, name), Buffer.from(base64, 'base64'));
  return '/api/media?f=' + name;
}

export async function readLocalMedia(name) {
  if (cloud || !/^[a-f0-9-]{36}\.(jpg|png|webp|mp4|mov|webm)$/.test(name)) return null;
  try {
    const bytes = await readFile(join(mediaFolder, name));
    const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }[name.split('.').pop()];
    return { bytes, type };
  } catch { return null; }
}

// Validation: keep the shapes the site expects, trim text, and only allow media we host.
const fail = (message) => { throw new Error(message); };

function text(value, max, label, required = false) {
  const clean = typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '';
  if (required && !clean) fail(label + ' cannot be empty.');
  if (clean.length > max) fail(label + ' is too long. Keep it under ' + max + ' characters.');
  return clean;
}

function media(value, label) {
  const src = typeof value === 'string' ? value.trim() : '';
  const ok = /^\/assets\/[a-z0-9/-]+\.(webp|jpg|png|mp4)$/.test(src) ||
    /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[\w./%-]+$/i.test(src) ||
    (!cloud && /^\/api\/media\?f=[a-f0-9-]{36}\.\w{3,4}$/.test(src));
  if (!ok) fail(label + ' needs to be uploaded again.');
  return src;
}

function photo(value, label, optional = false) {
  if (optional && (!value || !value.src)) return null;
  if (!value || typeof value !== 'object') fail(label + ' is missing.');
  return { src: media(value.src, label), alt: text(value.alt, 200, label + ' description') || label };
}

function url(value, label) {
  const clean = text(value, 500, label, true);
  if (!/^https:\/\/[^\s"'<>]+$/.test(clean)) fail(label + ' must be a full link starting with https://');
  return clean;
}

function list(value, max, label) {
  if (!Array.isArray(value)) fail(label + ' is missing.');
  if (value.length > max) fail('Keep ' + label.toLowerCase() + ' to ' + max + ' or fewer.');
  return value;
}

function span(value, label) {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length !== 2 || !value.every((time) => typeof time === 'string' && validTime(time))) fail('Check the times for ' + label + '.');
  if (value[0] >= value[1]) fail('For ' + label + ', closing time must be after opening time.');
  return value;
}

function email(value) {
  const clean = text(value, 120, 'Email address');
  if (clean && !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(clean)) fail('Check the email address.');
  return clean;
}

// A catering order. The code is the private part of the client's link.
export const orderStatuses = ['received', 'confirmed', 'baking', 'ready', 'done'];
export function order(value, index = 0) {
  const label = 'Order ' + (index + 1);
  const code = typeof value?.code === 'string' ? value.code : '';
  if (!/^[A-Z0-9]{6,12}$/.test(code)) fail(label + ' has a broken link code. Remove it and add it again.');
  const event = text(value.event, 100, label + ' name', true);
  if (!validDate(value.date)) fail('Add a date for ' + event + '.');
  if (value.time && !validTime(value.time)) fail('Check the time for ' + event + '.');
  if (!orderStatuses.includes(value.status)) fail('Choose a status for ' + event + '.');
  return {
    code, event, client: text(value.client, 100, event + ' client name'), date: value.date, time: value.time || '',
    fulfilment: value.fulfilment === 'delivery' ? 'delivery' : 'pickup', place: text(value.place, 200, event + ' address'),
    status: value.status, note: text(value.note, 800, event + ' message'),
    updated: typeof value.updated === 'string' && !Number.isNaN(Date.parse(value.updated)) ? value.updated : new Date().toISOString(),
    items: list(value.items || [], 60, 'Items in ' + event).map((item) => {
      const qty = item?.qty;
      if (!Number.isInteger(qty) || qty < 1 || qty > 10000) fail('Check the quantities in ' + event + '.');
      return { qty, name: text(item?.name, 100, 'An item in ' + event, true) };
    })
  };
}

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function validateSite(input) {
  if (!input || typeof input !== 'object') fail('Nothing to save.');
  const photos = list(input.photos, 8, 'Slideshow photos').map((item, index) => photo(item, 'Slideshow photo ' + (index + 1)));
  if (!photos.length) fail('Keep at least one slideshow photo.');
  const hours = list(input.hours, 7, 'Opening hours');
  if (hours.length !== 7) fail('Review the weekly opening hours.');
  const exceptions = Object.entries(input.exceptions && typeof input.exceptions === 'object' ? input.exceptions : {});
  if (exceptions.length > 60) fail('Keep special dates to 60 or fewer.');
  const business = input.business || {};
  const split = input.split || {};
  const story = input.story || {};
  const catering = input.catering || {};
  return {
    title: text(input.title, 80, 'Headline', true),
    intro: text(input.intro, 200, 'Intro line', true),
    photos,
    visitTitle: text(input.visitTitle, 80, 'Visit heading', true),
    visitIntro: text(input.visitIntro, 400, 'Visit page intro'),
    visitPhoto: photo(input.visitPhoto, 'Visit page photo'),
    visitCaption: text(input.visitCaption, 160, 'Visit photo caption'),
    hours: hours.map((value, index) => span(value, days[index])),
    exceptions: Object.fromEntries(exceptions.map(([date, value]) => {
      if (!validDate(date)) fail('Check the special hours dates.');
      return [date, span(value, date)];
    })),
    business: {
      street: text(business.street, 120, 'Street address', true), city: text(business.city, 120, 'City line', true),
      phone: text(business.phone, 30, 'Phone number', true), instagram: url(business.instagram, 'Instagram link'),
      orderUrl: url(business.orderUrl, 'Online ordering link'), maps: url(business.maps, 'Google Maps link'),
      email: email(business.email)
    },
    reelsTitle: text(input.reelsTitle, 80, 'Video section heading', true),
    reels: list(input.reels, 12, 'Videos').map((reel, index) => ({
      title: text(reel?.title, 80, 'Video ' + (index + 1) + ' caption'),
      video: media(reel?.video, 'Video ' + (index + 1)),
      poster: reel?.poster ? media(reel.poster, 'Video ' + (index + 1) + ' cover') : ''
    })),
    split: {
      title: text(split.title, 80, 'Photo section heading', true), text: text(split.text, 300, 'Photo section text'),
      link: text(split.link, 40, 'Photo section link'), photo: photo(split.photo, 'Photo section photo')
    },
    menu: list(input.menu, 20, 'Menu sections').map((section, index) => ({
      jump: text(section?.jump, 30, 'Menu section shortcut'),
      title: text(section?.title, 60, 'Menu section ' + (index + 1) + ' name', true),
      note: text(section?.note, 200, 'Menu section note'),
      items: list(section?.items, 80, 'Items in ' + (section?.title || 'a menu section')).map((item) => {
        const name = text(item?.name, 90, 'Menu item name', true);
        const cents = item?.cents;
        if (cents !== null && (!Number.isInteger(cents) || cents < 0 || cents > 100000)) fail('Check the price for ' + name + '.');
        return { name, cents, note: text(item?.note, 300, name + ' description'), soldOut: item?.soldOut === true };
      })
    })),
    menuNote: text(input.menuNote, 200, 'Menu small print'),
    menuUpdated: typeof input.menuUpdated === 'string' && !Number.isNaN(Date.parse(input.menuUpdated)) ? new Date(input.menuUpdated).toISOString() : '',
    story: {
      title: text(story.title, 80, 'Story page title', true), lede: text(story.lede, 200, 'Story opening line'),
      intro: text(story.intro, 1200, 'Story intro'), topPhoto: photo(story.topPhoto, 'Story top photo', true),
      sections: list(story.sections, 12, 'Story sections').map((section, index) => ({
        heading: text(section?.heading, 80, 'Story section ' + (index + 1) + ' heading'),
        text: text(section?.text, 3000, 'Story section ' + (index + 1) + ' text'),
        photo: photo(section?.photo, 'Story section ' + (index + 1) + ' photo', true),
        caption: text(section?.caption, 200, 'Story section ' + (index + 1) + ' caption')
      })),
      endPhotos: list(story.endPhotos, 4, 'Story closing photos').map((item, index) => photo(item, 'Closing photo ' + (index + 1)))
    },
    eventsTitle: text(input.eventsTitle, 80, 'Events page title', true),
    eventsIntro: text(input.eventsIntro, 300, 'Events page intro'),
    events: list(input.events || [], 30, 'Events').map((event, index) => {
      const name = text(event?.name, 100, 'Event ' + (index + 1) + ' name', true);
      if (!validDate(event?.date)) fail('Add a date for ' + name + '.');
      const link = text(event?.link, 500, name + ' link');
      if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) fail('The link for ' + name + ' must start with https://');
      return { name, date: event.date, time: text(event?.time, 60, name + ' time'), place: text(event?.place, 120, name + ' place'),
        text: text(event?.text, 600, name + ' description'), link };
    }),
    catering: {
      title: text(catering.title, 80, 'Catering heading', true), text: text(catering.text, 600, 'Catering text'),
      photo: photo(catering.photo, 'Events page photo')
    },
    orders: list(input.orders || [], 200, 'Catering orders').map(order)
  };
}
