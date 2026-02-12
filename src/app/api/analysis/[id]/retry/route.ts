import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { processPendingAnalysisById } from '@/lib/analysis/queue';
import { logError } from '@/lib/logger';
import { enforceTrustedOrigin } from '@/lib/security/origin';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const originErr = enforceTrustedOrigin(req);
  if (originErr) return originErr;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const analysisId = params.id;
  if (!analysisId) {
    return NextResponse.json({ message: 'Bad request' }, { status: 400 });
  }

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, analysisId)).limit(1);
  if (!analysis) {
    return NextResponse.json({ message: 'Analysis not found' }, { status: 404 });
  }
  const [doc] = await db.select().from(documents).where(eq(documents.id, analysis.documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }
  if (analysis.status !== 'failed') {
    return NextResponse.json({ message: 'Only failed analyses can be retried' }, { status: 409 });
  }

  await db
    .update(analyses)
    .set({
      status: 'pending',
      attemptCount: 0,
      errorMessage: null,
      completedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(analyses.id, analysisId));

  const dispatchPromise = processPendingAnalysisById(analysisId).catch((err) => {
    logError('Retry dispatch failed', { analysisId, error: String(err) });
    return false;
  });
  await Promise.race([
    dispatchPromise,
    new Promise((resolve) => setTimeout(resolve, 800)),
  ]);

  return NextResponse.json({ analysisId, status: 'pending', retried: true });
}
