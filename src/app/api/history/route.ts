import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents } from '@/lib/db';
import { eq, desc } from 'drizzle-orm';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const list = await db
    .select({
      id: analyses.id,
      documentId: analyses.documentId,
      filename: documents.filename,
      riskScore: analyses.riskScore,
      createdAt: analyses.createdAt,
    })
    .from(analyses)
    .innerJoin(documents, eq(documents.id, analyses.documentId))
    .where(eq(documents.userId, session.user.id))
    .orderBy(desc(analyses.createdAt))
    .limit(100);

  return NextResponse.json({ analyses: list });
}
