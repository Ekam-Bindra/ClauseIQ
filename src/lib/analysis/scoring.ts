const WEIGHTS = { high: 12, medium: 7, low: 3 };
const MISSING_WEIGHT = 5;

type Finding = { riskLevel: string; evidence?: string };

export function computeRiskScore(findings: Finding[]): { score: number; label: string } {
  let total = 0;
  for (const f of findings) {
    const level = (f.riskLevel ?? 'medium').toLowerCase();
    if (level === 'missing' || (f.evidence && f.evidence.toLowerCase().includes('not found'))) {
      total += MISSING_WEIGHT;
    } else {
      total += WEIGHTS[level as keyof typeof WEIGHTS] ?? WEIGHTS.medium;
    }
  }
  const score = Math.min(100, total);
  const label = score <= 33 ? 'Low' : score <= 66 ? 'Medium' : 'High';
  return { score, label };
}

export function buildNegotiationBullets(
  findings: Array<{ clauseType: string; negotiationSuggestion?: string; riskLevel?: string }>
): string[] {
  return findings
    .filter((f) => f.negotiationSuggestion && f.riskLevel !== 'low')
    .map((f) => `• ${f.clauseType.replace(/_/g, ' ')}: ${f.negotiationSuggestion}`);
}
