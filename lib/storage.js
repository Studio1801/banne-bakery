import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const cloud = Boolean(process.env.VERCEL);
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
const redisEnabled = Boolean(redisUrl && redisToken);
const namespace = process.env.DATA_NAMESPACE || 'banne-' + (process.env.VERCEL_ENV || 'local');
const folder = resolve(process.env.BANNE_DATA_DIR || '.banne-data');
export const ready = redisEnabled || !cloud;
const counters = new Map();
let pending = Promise.resolve();

async function redis(...args) {
  const response = await fetch(redisUrl, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + redisToken, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(7000)
  });
  if (!response.ok) throw new Error('Storage unavailable');
  const { result, error } = await response.json();
  if (error) throw new Error('Storage command failed');
  return result;
}

const key = (name) => namespace + ':' + name;

async function read(name) {
  try { return await readFile(join(folder, name + '.json'), 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

async function write(name, raw) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const path = join(folder, name + '.json');
  const temporary = path + '.' + randomUUID();
  await writeFile(temporary, raw, { mode: 0o600 });
  await rename(temporary, path);
}

function serialized(work) {
  const next = pending.then(work);
  pending = next.catch(() => {});
  return next;
}

export async function get(name) {
  const raw = redisEnabled ? await redis('GET', key(name)) : await read(name);
  return raw ? { raw, value: JSON.parse(raw) } : { raw: null, value: null };
}

export async function put(name, value) {
  const raw = JSON.stringify(value);
  if (redisEnabled) await redis('SET', key(name), raw);
  else await write(name, raw);
}

const compare = "local current = redis.call('GET', KEYS[1]) or ''; if current ~= ARGV[1] then return 0 end; redis.call('SET', KEYS[1], ARGV[2]); return 1";

export async function replace(name, before, value) {
  const raw = JSON.stringify(value);
  if (redisEnabled) return Boolean(await redis('EVAL', compare, 1, key(name), before ?? '', raw));
  return serialized(async () => {
    if (await read(name) !== before) return false;
    await write(name, raw);
    return true;
  });
}

const record = "if redis.call('EXISTS', KEYS[1]) == 1 then return 2 end; local site = redis.call('GET', KEYS[2]) or ''; if site ~= ARGV[1] then return 0 end; redis.call('SET', KEYS[1], ARGV[2]); redis.call('ZADD', KEYS[3], ARGV[3], KEYS[1]); return 1";

export async function recordOrder(order, siteRaw) {
  const orderKey = 'order-' + order.token;
  if (redisEnabled) return redis('EVAL', record, 3, key(orderKey), key('site'), key('orders'), siteRaw ?? '', JSON.stringify(order), Date.parse(order.createdAt));
  return serialized(async () => {
    if (await read(orderKey)) return 2;
    if (await read('site') !== siteRaw) return 0;
    await put(orderKey, order);
    return 1;
  });
}

export async function latestOrders() {
  if (redisEnabled) {
    const keys = await redis('ZREVRANGE', key('orders'), 0, 99);
    if (!keys.length) return [];
    return (await redis('MGET', ...keys)).filter(Boolean).map(JSON.parse);
  }
  const { readdir } = await import('node:fs/promises');
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const names = (await readdir(folder)).filter((name) => /^order-[a-f0-9-]{36}\.json$/i.test(name));
  const orders = await Promise.all(names.map(async (name) => JSON.parse(await read(name.slice(0, -5)))));
  return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
}

export async function limit(name, seconds, maximum) {
  if (redisEnabled) {
    const script = "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return count";
    return (await redis('EVAL', script, 1, key('limit:' + name), seconds)) <= maximum;
  }
  const now = Date.now();
  if (counters.size > 250) {
    for (const [id, entry] of counters) if (entry.until < now) counters.delete(id);
  }
  const previous = counters.get(name);
  const entry = previous?.until > now ? previous : { count: 0, until: now + seconds * 1000 };
  entry.count += 1;
  counters.set(name, entry);
  return entry.count <= maximum;
}
