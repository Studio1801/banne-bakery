export const zone = 'America/Los_Angeles';
export const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdays = [1, 2, 3, 4, 5, 6, 0];

const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function localClock(now = new Date()) {
  const parts = Object.fromEntries(pacific.formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: parts.year + '-' + parts.month + '-' + parts.day, time: parts.hour + ':' + parts.minute };
}

export function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + 'T12:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function validTime(time) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function timeLabel(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours % 12 || 12) + ':' + String(minutes).padStart(2, '0') + (hours < 12 ? ' am' : ' pm');
}

export function dateLabel(date) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
  }).format(new Date(date + 'T12:00:00Z'));
}

export function dateOffset(date, offset) {
  const next = new Date(date + 'T12:00:00Z');
  next.setUTCDate(next.getUTCDate() + offset);
  return next.toISOString().slice(0, 10);
}

export function slotsFor(settings, date, clock = localClock()) {
  if (!validDate(date) || date < clock.date || date > dateOffset(clock.date, 14)) return [];
  const index = new Date(date + 'T12:00:00Z').getUTCDay();
  const hours = Object.hasOwn(settings.exceptions, date) ? settings.exceptions[date] : settings.hours[index];
  if (!hours) return [];
  const asMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const times = [];
  for (let minute = asMinutes(hours[0]); minute < asMinutes(hours[1]); minute += 30) {
    const time = String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
    if (date > clock.date || time > clock.time) times.push(time);
  }
  return times;
}

export function pickupDates(settings, clock = localClock()) {
  return Array.from({ length: 15 }, (_, index) => dateOffset(clock.date, index))
    .filter((date) => slotsFor(settings, date, clock).length);
}

export const money = (cents) => cents === null ? 'Price to confirm' : '$' + (cents / 100).toFixed(2);

export function newOrder(payload, settings, clock = localClock()) {
  const { date, time, name, phone, notes = '', lines, token } = payload ?? {};
  if (typeof token !== 'string' || !/^[a-f0-9-]{36}$/i.test(token)) throw new Error('Please refresh checkout and try again.');
  if (typeof name !== 'string' || !name.trim() || name.length > 90) throw new Error('Enter the pickup name.');
  if (typeof phone !== 'string' || !/^\+?[0-9() .-]+$/.test(phone.trim()) || !/^\d{10,15}$/.test(phone.replace(/\D/g, ''))) throw new Error('Enter a valid phone number.');
  if (typeof notes !== 'string' || notes.length > 500) throw new Error('Keep pickup notes under 500 characters.');
  if (typeof date !== 'string' || !slotsFor(settings, date, clock).includes(time)) throw new Error('Choose an available pickup time.');
  if (!Array.isArray(lines) || !lines.length || lines.length > 35) throw new Error('Add items to your bag first.');
  const seen = new Set();
  const items = lines.map(({ id, quantity } = {}) => {
    if (seen.has(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Error('Check the quantities in your bag.');
    seen.add(id);
    const item = settings.items.find((entry) => entry.id === id);
    if (!item || item.soldOut || item.cents === null) throw new Error('An item in your bag changed. Review the menu and try again.');
    return { id, quantity, name: item.name, cents: item.cents };
  });
  if (items.reduce((total, item) => total + item.quantity, 0) > 60) throw new Error('Please call the bakery for an order over 60 items.');
  return { date, time, name: name.trim(), phone: phone.trim(), notes: notes.trim(), items,
    subtotal: items.reduce((total, item) => total + item.quantity * item.cents, 0) };
}
