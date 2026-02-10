import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, documents } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { deleteObject } from '@/lib/s3';

export async function DELETE(
  _req: Request,
  { params }: { params: { documentId: string } }
) {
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
    console.error('S3 delete error', e);
  }
  await db.delete(documents).where(eq(documents.id, documentId));
  return NextResponse.json({ ok: true });
}
