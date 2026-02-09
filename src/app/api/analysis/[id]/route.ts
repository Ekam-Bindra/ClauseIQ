import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents, findings } from '@/lib/db';
import { eq } from 'drizzle-orm';

function buildNegotiationBullets(
  findingsList: Array<{ clauseType: string; recommendation: string | null; severity: string }>
): string[] {
  return findingsList
    .filter((f) => f.recommendation && f.severity !== 'low')
    .map((f) => `• ${f.clauseType.replace(/_/g, ' ')}: ${f.recommendation}`);
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const id = params.id;
  if (!id) {
    return NextResponse.json({ message: 'Bad request' }, { status: 400 });
  }

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
  if (!analysis) {
    return NextResponse.json({ message: 'Analysis not found' }, { status: 404 });
  }

  const [doc] = await db.select().from(documents).where(eq(documents.id, analysis.documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }

  const findingsList = await db.select().from(findings).where(eq(findings.analysisId, id));

  const payload = {
    status: analysis.status,
    errorMessage: analysis.errorMessage ?? undefined,
    riskScore: analysis.riskScore,
    riskLabel:
      analysis.riskScore != null
        ? analysis.riskScore <= 33
          ? 'Low'
          : analysis.riskScore <= 66
            ? 'Medium'
            : 'High'
        : null,
    summary: analysis.summary,
    filename: doc.filename,
    findings: findingsList.map((f) => ({
      id: f.id,
      clauseType: f.clauseType,
      severity: f.severity,
      snippet: f.snippet,
      page: f.page,
      recommendation: f.recommendation,
    })),
    negotiationBullets: buildNegotiationBullets(findingsList),
  };

  return NextResponse.json(payload);
}
