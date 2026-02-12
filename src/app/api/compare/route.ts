import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { and, eq, inArray } from 'drizzle-orm';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents, findings } from '@/lib/db';
import { compareFindings } from '@/lib/analysis/compare';

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const leftId = url.searchParams.get('leftId');
  const rightId = url.searchParams.get('rightId');
  if (!leftId || !rightId) {
    return NextResponse.json({ message: 'leftId and rightId are required' }, { status: 400 });
  }
  if (leftId === rightId) {
    return NextResponse.json({ message: 'Select two different analyses' }, { status: 400 });
  }

  const rows = await db
    .select({
      id: analyses.id,
      status: analyses.status,
      riskScore: analyses.riskScore,
      createdAt: analyses.createdAt,
      filename: documents.filename,
      userId: documents.userId,
    })
    .from(analyses)
    .innerJoin(documents, eq(documents.id, analyses.documentId))
    .where(and(inArray(analyses.id, [leftId, rightId]), eq(documents.userId, session.user.id)));

  const left = rows.find((r) => r.id === leftId);
  const right = rows.find((r) => r.id === rightId);
  if (!left || !right) {
    return NextResponse.json({ message: 'One or both analyses not found' }, { status: 404 });
  }
  if (left.status !== 'completed' || right.status !== 'completed') {
    return NextResponse.json({ message: 'Both analyses must be completed before comparison' }, { status: 400 });
  }

  const findingsRows = await db
    .select({
      analysisId: findings.analysisId,
      clauseType: findings.clauseType,
      severity: findings.severity,
      recommendation: findings.recommendation,
    })
    .from(findings)
    .where(inArray(findings.analysisId, [leftId, rightId]));

  const leftFindings = findingsRows
    .filter((f) => f.analysisId === leftId)
    .map((f) => ({
      clauseType: f.clauseType,
      severity: (f.severity === 'high' || f.severity === 'low' ? f.severity : 'medium') as 'high' | 'medium' | 'low',
      recommendation: f.recommendation,
    }));
  const rightFindings = findingsRows
    .filter((f) => f.analysisId === rightId)
    .map((f) => ({
      clauseType: f.clauseType,
      severity: (f.severity === 'high' || f.severity === 'low' ? f.severity : 'medium') as 'high' | 'medium' | 'low',
      recommendation: f.recommendation,
    }));

  const compared = compareFindings(leftFindings, rightFindings);
  const scoreDelta = (right.riskScore ?? 0) - (left.riskScore ?? 0);

  return NextResponse.json({
    baseline: {
      id: left.id,
      filename: left.filename,
      createdAt: left.createdAt,
      riskScore: left.riskScore,
    },
    candidate: {
      id: right.id,
      filename: right.filename,
      createdAt: right.createdAt,
      riskScore: right.riskScore,
    },
    scoreDelta,
    summary: {
      worsenedCount: compared.worsened.length,
      improvedCount: compared.improved.length,
      addedCount: compared.added.length,
      removedCount: compared.removed.length,
    },
    deltas: compared.deltas,
    worsened: compared.worsened,
    improved: compared.improved,
    added: compared.added,
    removed: compared.removed,
  });
}
