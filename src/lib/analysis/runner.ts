import { db, analyses, documents, findings, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { getObjectBuffer } from '@/lib/s3';
import { extractText } from '@/lib/analysis/extract';
import { detectClauses } from '@/lib/analysis/clauses';
import { computeRiskScore } from '@/lib/analysis/scoring';
import { FREE_MAX_PAGES, PAID_MAX_PAGES } from '@/lib/limits';

export async function runAnalysisJob(analysisId: string): Promise<void> {
  await db.update(analyses).set({ status: 'extracting' }).where(eq(analyses.id, analysisId));

  const [row] = await db.select().from(analyses).where(eq(analyses.id, analysisId)).limit(1);
  if (!row) return;

  const [doc] = await db.select().from(documents).where(eq(documents.id, row.documentId)).limit(1);
  if (!doc) {
    await db.update(analyses).set({ status: 'failed', errorMessage: 'Document not found' }).where(eq(analyses.id, analysisId));
    return;
  }

  let text: string;
  let pageCount: number;
  try {
    const buffer = await getObjectBuffer(doc.storageKey);
    const result = await extractText(buffer, doc.mimeType);
    text = result.text;
    pageCount = result.pages;
  } catch (e) {
    console.error('Extract failed', e);
    await db.update(analyses).set({ status: 'failed', errorMessage: 'Text extraction failed' }).where(eq(analyses.id, analysisId));
    return;
  }

  await db.update(documents).set({ pages: pageCount }).where(eq(documents.id, doc.id));

  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, doc.userId)).limit(1);
  const maxPages = sub?.plan === 'pro' ? PAID_MAX_PAGES : FREE_MAX_PAGES;
  if (pageCount > maxPages) {
    await db.update(analyses).set({
      status: 'failed',
      errorMessage: `Document has ${pageCount} pages; your plan allows max ${maxPages} pages.`,
    }).where(eq(analyses.id, analysisId));
    return;
  }

  await db.update(analyses).set({ status: 'analyzing' }).where(eq(analyses.id, analysisId));

  let clauseFindings: Array<{ clauseType: string; riskLevel: string; evidence: string; explanation: string; negotiationSuggestion: string; page?: number }>;
  try {
    clauseFindings = await detectClauses(text);
  } catch (e) {
    console.error('Clause detection failed', e);
    await db.update(analyses).set({ status: 'failed', errorMessage: 'Analysis failed' }).where(eq(analyses.id, analysisId));
    return;
  }

  const { score, label } = computeRiskScore(clauseFindings);
  const summary = clauseFindings.length
    ? `Found ${clauseFindings.length} clause(s) of interest. Risk score ${score}/100 (${label}).`
    : 'No standard risk clauses were clearly identified.';

  await db.insert(findings).values(
    clauseFindings.map((f) => ({
      analysisId,
      clauseType: f.clauseType,
      severity: (f.riskLevel?.toLowerCase() ?? 'medium') as 'high' | 'medium' | 'low',
      snippet: f.evidence?.slice(0, 2000) ?? '',
      page: f.page ?? null,
      recommendation: f.negotiationSuggestion ?? null,
    }))
  );

  await db
    .update(analyses)
    .set({
      status: 'completed',
      riskScore: score,
      summary,
      completedAt: new Date(),
    })
    .where(eq(analyses.id, analysisId));
}
