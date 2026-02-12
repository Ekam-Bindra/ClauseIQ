import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents, subscriptions, findings } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { generateReportPdf } from '@/lib/pdf-report';
import { isAdminEmail } from '@/lib/admin';

function buildNegotiationBullets(
  findingsList: Array<{ clauseType: string; recommendation: string | null; severity: string }>
): string[] {
  return findingsList
    .filter((f) => f.recommendation && f.severity !== 'low')
    .map((f) => `• ${f.clauseType.replace(/_/g, ' ')}: ${f.recommendation}`);
}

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
  const isAdmin = isAdminEmail(session.user.email);
  if (!isAdmin && sub?.plan !== 'pro') {
    return NextResponse.json(
      { message: 'PDF export is available on the paid plan. Upgrade in Billing.' },
      { status: 403 }
    );
  }

  const findingsList = await db.select().from(findings).where(eq(findings.analysisId, analysisId));
  const riskLabel =
    analysis.riskScore != null
      ? analysis.riskScore <= 33
        ? 'Low'
        : analysis.riskScore <= 66
          ? 'Medium'
          : 'High'
      : 'Unknown';

  const pdfBuffer = generateReportPdf({
    filename: doc.filename,
    riskScore: analysis.riskScore ?? 0,
    riskLabel,
    summary: analysis.summary,
    findings: findingsList.map((f) => ({
      clauseType: f.clauseType,
      severity: f.severity,
      snippet: f.snippet,
      page: f.page,
      recommendation: f.recommendation,
    })),
    negotiationBullets: buildNegotiationBullets(findingsList),
  });

  const safeName = doc.filename.replace(/[^a-zA-Z0-9.-]/g, '_').slice(0, 80) || 'report';
  const disposition = `attachment; filename="${safeName}-analysis.pdf"`;
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': disposition,
      'Content-Length': String(pdfBuffer.length),
    },
  });
}
