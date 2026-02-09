import { db, users } from '@/lib/db';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

const ITERATIONS = 100000;
const KEY_LEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LEN, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LEN, 'sha256').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(derived));
}

export async function getUserIdByEmail(email: string): Promise<{ id: string; email: string; name: string | null; passwordHash: string } | null> {
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, email: row.email, name: row.name, passwordHash: row.passwordHash };
}

export async function createUser(email: string, password: string, name: string | null) {
  const passwordHash = hashPassword(password);
  const [user] = await db.insert(users).values({
    email: email.toLowerCase().trim(),
    name: name || null,
    passwordHash,
  }).returning({ id: users.id, email: users.email, name: users.name });
  return user!;
}
