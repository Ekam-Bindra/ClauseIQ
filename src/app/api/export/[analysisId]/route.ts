import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';

export async function GET(
  _req: Request,
  { params }: { params: { analysisId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const analysisId = params.analysisId;
  if (!analysisId) {
    return NextResponse.json({ message: 'Bad request' }, { status: 400 });
  }

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, analysisId)).limit(1);
  if (!analysis || analysis.status !== 'completed') {
    return NextResponse.json({ message: 'Analysis not found or not ready' }, { status: 404 });
  }

  const [doc] = await db.select().from(documents).where(eq(documents.id, analysis.documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }

  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, session.user.id)).limit(1);
  if (sub?.plan !== 'pro') {
    return NextResponse.json(
      { message: 'PDF export is available on the paid plan. Upgrade in Billing.' },
      { status: 403 }
    );
  }

  return NextResponse.json(
    { message: 'PDF export not implemented yet; use the web report.' },
    { status: 501 }
  );
}
