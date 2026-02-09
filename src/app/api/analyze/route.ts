import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, documents, analyses } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { runAnalysisJob } from '@/lib/analysis/runner';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  let body: { documentId: string };
  try {
    body = await req.json();
    if (!body?.documentId) throw new Error('documentId required');
  } catch {
    return NextResponse.json({ message: 'Invalid body' }, { status: 400 });
  }

  const [doc] = await db.select().from(documents).where(eq(documents.id, body.documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Document not found' }, { status: 404 });
  }

  const [analysis] = await db
    .insert(analyses)
    .values({ documentId: doc.id, status: 'pending' })
    .returning({ id: analyses.id });

  if (!analysis) {
    return NextResponse.json({ message: 'Failed to create analysis' }, { status: 500 });
  }

  runAnalysisJob(analysis.id).catch((err) => {
    console.error('Analysis job failed', analysis.id, err);
  });

  return NextResponse.json({ analysisId: analysis.id });
}
