import { seed } from '../public/seed.js';
import { validDate, validTime } from '../public/rules.js';

export const initialSite = { published: seed, draft: null, revision: 0 };
export const photoPattern = /^(?:\/assets\/[a-z0-9-]+\.webp|\/api\/photo\?id=[a-f0-9-]{36})$/;
export const photosOf = (content) => [
  ...content.photos, content.featurePhoto, content.visitPhoto, ...content.items.map((item) => item.photo)
].filter(Boolean);

function text(value, length) {
  if (typeof value !== 'string' || !value.trim() || value.length > length) throw new Error('Check the length of each text field.');
  return value.trim();
}

function photo(value) {
  if (!value || typeof value.src !== 'string' || !photoPattern.test(value.src)) throw new Error('Upload a valid bakery photo.');
  return { src: value.src, alt: text(value.alt, 160) };
}

function span(value) {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length !== 2 || !value.every((time) => typeof time === 'string' && validTime(time)) || value[0] >= value[1]) throw new Error('Choose opening and closing times in order.');
  return value;
}

export function validateDraft(value) {
  if (!value || !Array.isArray(value.photos) || !value.photos.length || value.photos.length > 8) throw new Error('Keep one to eight homepage photos.');
  if (!Array.isArray(value.hours) || value.hours.length !== 7) throw new Error('Review the weekly opening hours.');
  const exceptions = Object.entries(value.exceptions ?? {});
  if (exceptions.length > 60 || exceptions.some(([date]) => !validDate(date))) throw new Error('Check the special hours dates.');
  if (!Array.isArray(value.items) || value.items.length !== seed.items.length) throw new Error('Review the menu items.');
  const items = seed.items.map((original) => {
    const candidate = value.items.find(({ id }) => id === original.id);
    if (!candidate || typeof candidate.soldOut !== 'boolean') throw new Error('Review the menu items.');
    const cents = candidate.cents;
    if (cents !== null && (!Number.isInteger(cents) || cents < 0 || cents > 100000)) throw new Error('Enter a price between $0 and $1,000.');
    return { ...original, name: text(candidate.name, 90), cents, soldOut: candidate.soldOut,
      photo: candidate.photo ? photo(candidate.photo) : null };
  });
  return {
    title: text(value.title, 90), intro: text(value.intro, 160),
    featureTitle: text(value.featureTitle, 90), featureText: text(value.featureText, 350),
    visitTitle: text(value.visitTitle, 90), photos: value.photos.map(photo),
    featurePhoto: photo(value.featurePhoto), visitPhoto: photo(value.visitPhoto),
    hours: value.hours.map(span), exceptions: Object.fromEntries(exceptions.map(([date, hours]) => [date, span(hours)])), items
  };
}
