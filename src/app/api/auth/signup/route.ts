import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createUser, getUserIdByEmail } from '@/lib/db/users';

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().max(255).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password, name } = bodySchema.parse(body);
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
