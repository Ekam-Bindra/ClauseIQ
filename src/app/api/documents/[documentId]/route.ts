import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, documents } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { deleteObject } from '@/lib/s3';
import { enforceTrustedOrigin } from '@/lib/security/origin';
import { logError } from '@/lib/logger';

export async function DELETE(
  req: Request,
  { params }: { params: { documentId: string } }
) {
  const originErr = enforceTrustedOrigin(req);
  if (originErr) return originErr;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const documentId = params.documentId;
  if (!documentId) {
    return NextResponse.json({ message: 'Bad request' }, { status: 400 });
  }

  const [doc] = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Document not found' }, { status: 404 });
  }

  try {
    await deleteObject(doc.storageKey);
  } catch (e) {
    logError('Object delete failed during document deletion', { error: String(e), documentId });
  }
  await db.delete(documents).where(eq(documents.id, documentId));
  return NextResponse.json({ ok: true });
}
