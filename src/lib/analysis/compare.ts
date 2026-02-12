export type CompareFinding = {
  clauseType: string;
  severity: 'high' | 'medium' | 'low';
  recommendation: string | null;
};

export type ClauseDelta = {
  clauseType: string;
  from: 'high' | 'medium' | 'low' | null;
  to: 'high' | 'medium' | 'low' | null;
  direction: 'added' | 'removed' | 'worsened' | 'improved' | 'unchanged';
  recommendation: string | null;
};

function severityRank(severity: CompareFinding['severity'] | null): number {
  if (severity === 'high') return 3;
  if (severity === 'medium') return 2;
  if (severity === 'low') return 1;
  return 0;
}

function higherSeverity(
  a: CompareFinding['severity'] | null,
  b: CompareFinding['severity'] | null,
): CompareFinding['severity'] | null {
  return severityRank(a) >= severityRank(b) ? a : b;
}

export function summarizeByClause(findings: CompareFinding[]): Map<string, CompareFinding> {
  const map = new Map<string, CompareFinding>();
  for (const finding of findings) {
    const existing = map.get(finding.clauseType);
    if (!existing) {
      map.set(finding.clauseType, finding);
      continue;
    }
    const selectedSeverity = higherSeverity(existing.severity, finding.severity);
    map.set(finding.clauseType, {
      clauseType: finding.clauseType,
      severity: selectedSeverity ?? 'low',
      recommendation: existing.recommendation || finding.recommendation,
    });
  }
  return map;
}

export function compareFindings(
  baselineFindings: CompareFinding[],
  candidateFindings: CompareFinding[],
): {
  deltas: ClauseDelta[];
  added: ClauseDelta[];
  removed: ClauseDelta[];
  worsened: ClauseDelta[];
  improved: ClauseDelta[];
} {
  const baselineByClause = summarizeByClause(baselineFindings);
  const candidateByClause = summarizeByClause(candidateFindings);
  const keys = new Set<string>([
    ...Array.from(baselineByClause.keys()),
    ...Array.from(candidateByClause.keys()),
  ]);

  const deltas: ClauseDelta[] = [];
  for (const clauseType of Array.from(keys)) {
    const from = baselineByClause.get(clauseType)?.severity ?? null;
    const to = candidateByClause.get(clauseType)?.severity ?? null;
    const recommendation =
      candidateByClause.get(clauseType)?.recommendation
      ?? baselineByClause.get(clauseType)?.recommendation
      ?? null;

    let direction: ClauseDelta['direction'] = 'unchanged';
    if (!from && to) direction = 'added';
    else if (from && !to) direction = 'removed';
    else if (severityRank(to) > severityRank(from)) direction = 'worsened';
    else if (severityRank(to) < severityRank(from)) direction = 'improved';

    deltas.push({ clauseType, from, to, direction, recommendation });
  }

  const sortBySeverity = (a: ClauseDelta, b: ClauseDelta) => severityRank(b.to ?? b.from) - severityRank(a.to ?? a.from);
  const added = deltas.filter((d) => d.direction === 'added').sort(sortBySeverity);
  const removed = deltas.filter((d) => d.direction === 'removed').sort(sortBySeverity);
  const worsened = deltas.filter((d) => d.direction === 'worsened').sort(sortBySeverity);
  const improved = deltas.filter((d) => d.direction === 'improved').sort(sortBySeverity);

  return { deltas, added, removed, worsened, improved };
}
