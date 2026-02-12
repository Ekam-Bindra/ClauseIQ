import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, documents } from '@/lib/db';
import { uploadBuffer } from '@/lib/s3';
import { nanoid } from 'nanoid';
import { getMonthKey } from '@/lib/limits';
import { usage } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { getPlanLimits, normalizePlan } from '@/lib/limits';
import { checkUploadLimit } from '@/lib/ratelimit';
import { subscriptions } from '@/lib/db/schema';
import { scanUploadedFile } from '@/lib/security/upload-scan';
import { isAdminEmail } from '@/lib/admin';
import { enforceTrustedOrigin } from '@/lib/security/origin';

const ALLOWED_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

export async function POST(req: Request) {
  const originErr = enforceTrustedOrigin(req);
  if (originErr) return originErr;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const isAdmin = isAdminEmail(session.user.email);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  if (!isAdmin) {
    const limit = await checkUploadLimit(session.user.id, ip);
    if (!limit.ok) {
      return NextResponse.json(
        { message: `Too many uploads. Try again in ${limit.retryAfter ?? 60} seconds.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter ?? 60) } }
      );
    }
  }
  const contentType = req.headers.get('content-type') ?? '';
  if (!contentType.includes('multipart/form-data')) {
    return NextResponse.json({ message: 'Expected multipart/form-data' }, { status: 400 });
  }
  let file: File;
  try {
    const form = await req.formData();
    file = form.get('file') as File;
    if (!file?.size) {
      return NextResponse.json({ message: 'No file provided' }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ message: 'Invalid form data' }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ message: 'Only PDF and DOCX are allowed' }, { status: 400 });
  }

  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, session.user.id)).limit(1);
  const plan = normalizePlan(sub?.plan, sub?.status);
  const planLimits = getPlanLimits(plan);

  if (!isAdmin && file.size > planLimits.maxFileMb * 1024 * 1024) {
    return NextResponse.json({ message: `File must be under ${planLimits.maxFileMb} MB for your plan.` }, { status: 400 });
  }

  const month = getMonthKey();
  const usageRows = await db.select().from(usage).where(and(eq(usage.userId, session.user.id), eq(usage.month, month)));
  const current = usageRows[0]?.uploadsCount ?? 0;
  if (!isAdmin && current >= planLimits.uploadsPerMonth) {
    return NextResponse.json({ message: 'Monthly upload limit reached. Upgrade for more.' }, { status: 403 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    await scanUploadedFile({ filename: file.name, mimeType: file.type, buffer });
  } catch (e) {
    return NextResponse.json({ message: e instanceof Error ? e.message : 'File failed security checks' }, { status: 400 });
  }
  const lowerName = file.name.toLowerCase();
  const ext = lowerName.endsWith('.pdf') ? 'pdf' : 'docx';
  const storageKey = `uploads/${session.user.id}/${nanoid()}.${ext}`;

  try {
    await uploadBuffer(storageKey, buffer, file.type);
  } catch (e) {
    const { logError } = await import('@/lib/logger');
    logError('S3 upload failed', { error: String(e) });
    return NextResponse.json({ message: 'Upload failed' }, { status: 500 });
  }

  const [doc] = await db
    .insert(documents)
    .values({
      userId: session.user.id,
      filename: file.name,
      storageKey,
      mimeType: file.type,
    })
    .returning({ id: documents.id });

  if (!doc) {
    return NextResponse.json({ message: 'Failed to save document' }, { status: 500 });
  }

  await db
    .insert(usage)
    .values({ userId: session.user.id, month, uploadsCount: 1 })
    .onConflictDoUpdate({
      target: [usage.userId, usage.month],
      set: { uploadsCount: sql`${usage.uploadsCount} + 1` },
    });

  return NextResponse.json({ documentId: doc.id });
}
