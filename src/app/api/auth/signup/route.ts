import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createUser, getUserIdByEmail } from '@/lib/db/users';
import { checkSignupLimit } from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/captcha';
import { enforceTrustedOrigin } from '@/lib/security/origin';

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().max(255).optional(),
  captchaToken: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const originErr = enforceTrustedOrigin(req);
    if (originErr) return originErr;

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
    const rate = await checkSignupLimit(ip);
    if (!rate.ok) {
      return NextResponse.json(
        { message: `Too many sign up attempts. Try again in ${rate.retryAfter ?? 60} seconds.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter ?? 60) } }
      );
    }

    const body = await req.json();
    const { email, password, name, captchaToken } = bodySchema.parse(body);

    if (process.env.TURNSTILE_SECRET_KEY) {
      const ok = await verifyTurnstileToken(captchaToken ?? '', ip);
      if (!ok) {
        return NextResponse.json({ message: 'Captcha verification failed' }, { status: 400 });
      }
    }

    const existing = await getUserIdByEmail(email);
    if (existing) {
      return NextResponse.json({ message: 'Email already registered' }, { status: 400 });
    }
    await createUser(email, password, name ?? null);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ message: e.errors[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    return NextResponse.json({ message: 'Sign up failed' }, { status: 500 });
  }
}
