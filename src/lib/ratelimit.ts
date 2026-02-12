const store = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60 * 1000;
const MAX_UPLOAD_PER_WINDOW = 5;
const MAX_ANALYZE_PER_WINDOW = 10;
const MAX_SIGNUP_PER_WINDOW = 5;
const MAX_LOGIN_PER_WINDOW = 10;
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

function cleanup() {
  const now = Date.now();
  store.forEach((v, key) => {
    if (v.resetAt < now) store.delete(key);
  });
}

function checkRateLimitMemory(key: string, max: number): { ok: boolean; retryAfter?: number } {
  cleanup();
  const now = Date.now();
  const entry = store.get(key);
  if (!entry) {
    store.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }
  if (entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }
  if (entry.count >= max) {
    return { ok: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count++;
  return { ok: true };
}

async function upstashPipeline(commands: Array<Array<string | number>>): Promise<any[]> {
  const res = await fetch(`${UPSTASH_URL}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Upstash request failed (${res.status})`);
  }
  const json = await res.json();
  return Array.isArray(json) ? json : [];
}

async function checkRateLimitDistributed(key: string, max: number): Promise<{ ok: boolean; retryAfter?: number }> {
  const bucket = Math.floor(Date.now() / WINDOW_MS);
  const redisKey = `rl:${key}:${bucket}`;
  const ttlSec = Math.ceil(WINDOW_MS / 1000) + 1;
  const rows = await upstashPipeline([
    ['INCR', redisKey],
    ['EXPIRE', redisKey, ttlSec],
    ['TTL', redisKey],
  ]);
  const count = Number(rows[0]?.result ?? 0);
  const ttl = Number(rows[2]?.result ?? ttlSec);
  if (count > max) return { ok: false, retryAfter: Math.max(1, ttl) };
  return { ok: true };
}

export async function checkRateLimit(key: string, max: number): Promise<{ ok: boolean; retryAfter?: number }> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    return checkRateLimitMemory(key, max);
  }
  try {
    return await checkRateLimitDistributed(key, max);
  } catch {
    return checkRateLimitMemory(key, max);
  }
}

export function getUploadRateLimitKey(userId: string, ip: string): string {
  return `upload:${userId}:${ip}`;
}

export function getAnalyzeRateLimitKey(userId: string, ip: string): string {
  return `analyze:${userId}:${ip}`;
}

export function getSignupRateLimitKey(ip: string): string {
  return `signup:${ip}`;
}

export function getLoginRateLimitKey(ip: string, email?: string | null): string {
  const normalizedEmail = (email ?? '').toLowerCase().trim();
  return `login:${ip}:${normalizedEmail || 'unknown'}`;
}

export async function checkUploadLimit(userId: string, ip: string): Promise<{ ok: boolean; retryAfter?: number }> {
  return checkRateLimit(getUploadRateLimitKey(userId, ip), MAX_UPLOAD_PER_WINDOW);
}

export async function checkAnalyzeLimit(userId: string, ip: string): Promise<{ ok: boolean; retryAfter?: number }> {
  return checkRateLimit(getAnalyzeRateLimitKey(userId, ip), MAX_ANALYZE_PER_WINDOW);
}

export async function checkSignupLimit(ip: string): Promise<{ ok: boolean; retryAfter?: number }> {
  return checkRateLimit(getSignupRateLimitKey(ip), MAX_SIGNUP_PER_WINDOW);
}

export async function checkLoginLimit(ip: string, email?: string | null): Promise<{ ok: boolean; retryAfter?: number }> {
  return checkRateLimit(getLoginRateLimitKey(ip, email), MAX_LOGIN_PER_WINDOW);
}
