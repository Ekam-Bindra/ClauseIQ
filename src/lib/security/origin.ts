import { NextResponse } from 'next/server';

function getAllowedOrigins(): string[] {
  const raw = (process.env.ALLOWED_ORIGINS ?? process.env.NEXTAUTH_URL ?? '').trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

export function isTrustedOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  if (origin === 'null') return false;

  const allowed = getAllowedOrigins();
  if (allowed.length > 0) {
    return allowed.includes(origin);
  }

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') ?? 'https';
  if (!host) return false;
  return origin === `${proto}://${host}`;
}

export function enforceTrustedOrigin(req: Request): NextResponse | null {
  if (isTrustedOrigin(req)) return null;
  return NextResponse.json({ message: 'Forbidden origin' }, { status: 403 });
}
