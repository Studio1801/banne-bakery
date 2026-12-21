// Google reviews for the editor's Reviews tab.
// With GOOGLE_PLACES_API_KEY set, the rating, review count and newest reviews come from the Google Places API
// and are checked again every few minutes. Without a key, the tab shows a dated snapshot of the Google listing.
const key = process.env.GOOGLE_PLACES_API_KEY || '';
let placeId = process.env.GOOGLE_PLACE_ID || '';
let cache = null; // { at, value }
let lastFresh = 0;

// Read from B’anne’s Google Maps listing on Dec 21, 2026.
const snapshot = {
  mode: 'snapshot', takenAt: '2026-12-21', rating: 4.4, count: 44,
  breakdown: { 5: 33, 4: 3, 3: 4, 2: 1, 1: 3 },
  // The three newest reviews on the listing that day, shortened to their opening lines.
  reviews: [
    { id: 'demo-1', author: 'Kalolaine A.', rating: 5, when: 'a week ago', time: '2026-12-14T18:00:00Z', text: 'Cute little bakery with delicious pastries. …', url: '' },
    { id: 'demo-2', author: 'Lizzy', rating: 5, when: '4 months ago', time: '2026-08-20T18:00:00Z', text: 'We really enjoyed our visit to B’anne Bakery in San Jose’s Japantown! …', url: '' },
    { id: 'demo-3', author: 'Fatima S.', rating: 5, when: '9 months ago', time: '2026-03-20T18:00:00Z', text: 'I had the chance to attend the grand opening. …', url: '' }
  ],
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=B%27anne+Bakery+224+Jackson+St+San+Jose+CA'
};

async function google(path, init = {}) {
  const response = await fetch((process.env.GOOGLE_PLACES_BASE || 'https://places.googleapis.com/v1/') + path, {
    ...init, signal: AbortSignal.timeout(8000),
    headers: { 'X-Goog-Api-Key': key, 'Content-Type': 'application/json', ...init.headers }
  });
  if (!response.ok) throw new Error('Google didn’t answer just now (' + response.status + '). Showing the last check.');
  return response.json();
}

async function findPlace() {
  const result = await google('places:searchText', {
    method: 'POST', headers: { 'X-Goog-FieldMask': 'places.id' },
    body: JSON.stringify({ textQuery: 'B’anne Bakery, 224 Jackson St, San Jose, CA 95112' })
  });
  const id = result.places?.[0]?.id;
  if (!id) throw new Error('Google couldn’t find the bakery’s listing. Add GOOGLE_PLACE_ID in Vercel.');
  return id;
}

export async function loadReviews({ fresh = false } = {}) {
  if (!key) return snapshot;
  const age = cache ? Date.now() - cache.at : Infinity;
  if (cache && age < 10 * 60000 && !(fresh && Date.now() - lastFresh > 60000)) return cache.value;
  if (fresh) lastFresh = Date.now();
  try {
    if (!placeId) placeId = await findPlace();
    const place = await google('places/' + encodeURIComponent(placeId), {
      headers: { 'X-Goog-FieldMask': 'id,rating,userRatingCount,reviews,googleMapsUri' }
    });
    const value = {
      mode: 'live', checkedAt: new Date().toISOString(), rating: place.rating ?? null, count: place.userRatingCount ?? 0,
      mapsUrl: place.googleMapsUri || snapshot.mapsUrl, writeUrl: 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(place.id),
      reviews: (place.reviews || []).map((review) => ({
        id: review.name || review.publishTime || '',
        author: review.authorAttribution?.displayName || 'A Google user', authorUrl: review.authorAttribution?.uri || '',
        rating: review.rating, when: review.relativePublishTimeDescription || '', time: review.publishTime || '',
        text: review.text?.text || review.originalText?.text || '', url: review.googleMapsUri || ''
      })).sort((a, b) => b.time.localeCompare(a.time))
    };
    cache = { at: Date.now(), value };
    return value;
  } catch (error) {
    if (cache) return { ...cache.value, warning: error.message };
    throw error;
  }
}
