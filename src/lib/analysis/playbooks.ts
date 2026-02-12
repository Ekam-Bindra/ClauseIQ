export type PlaybookId = 'freelancer' | 'startup' | 'agency' | 'procurement';

export type FindingInput = {
  clauseType: string;
  severity: 'high' | 'medium' | 'low';
  recommendation: string | null;
  snippet: string;
};

export type PlaybookConfig = {
  id: PlaybookId;
  name: string;
  audience: string;
  summary: string;
  priorityClauseTypes: string[];
  dealBreakerClauseTypes: string[];
  negotiationFocus: string[];
  defaultThresholdHigh: number;
  defaultThresholdMedium: number;
};

const PLAYBOOKS: Record<PlaybookId, PlaybookConfig> = {
  freelancer: {
    id: 'freelancer',
    name: 'Freelancer Defense',
    audience: 'Independent professionals',
    summary: 'Protect liability, payment speed, IP ownership, and termination flexibility.',
    priorityClauseTypes: ['payment_late_fees', 'ip_ownership', 'indemnity', 'termination', 'limitation_of_liability'],
    dealBreakerClauseTypes: ['indemnity', 'ip_ownership', 'limitation_of_liability', 'termination'],
    negotiationFocus: [
      'Mutual and capped liability terms',
      'Clear payment timelines and late-fee caps',
      'IP rights limited to deliverables and paid scope',
    ],
    defaultThresholdHigh: 75,
    defaultThresholdMedium: 45,
  },
  startup: {
    id: 'startup',
    name: 'Startup GTM',
    audience: 'SaaS and product startups',
    summary: 'Control data, security, renewal lock-ins, and commercial downside.',
    priorityClauseTypes: ['data_usage_sharing', 'confidentiality', 'auto_renewal', 'limitation_of_liability', 'indemnity'],
    dealBreakerClauseTypes: ['data_usage_sharing', 'indemnity', 'limitation_of_liability', 'governing_law_venue'],
    negotiationFocus: [
      'Restrict downstream data sharing and broad processing rights',
      'Mutual indemnity and sensible caps',
      'No forced auto-renew without notice and easy exit',
    ],
    defaultThresholdHigh: 70,
    defaultThresholdMedium: 40,
  },
  agency: {
    id: 'agency',
    name: 'Agency Margin Guard',
    audience: 'Agencies and consultancies',
    summary: 'Protect scope control, acceptance criteria, and payment certainty.',
    priorityClauseTypes: ['acceptance_criteria', 'payment_late_fees', 'change_of_control', 'termination', 'assignment'],
    dealBreakerClauseTypes: ['acceptance_criteria', 'indemnity', 'limitation_of_liability', 'termination'],
    negotiationFocus: [
      'Objective acceptance gates with timeline limits',
      'Scope change process tied to timeline and fees',
      'Termination only with cure windows and earned-fee protection',
    ],
    defaultThresholdHigh: 72,
    defaultThresholdMedium: 42,
  },
  procurement: {
    id: 'procurement',
    name: 'Procurement Safety',
    audience: 'Buyers and procurement/legal ops teams',
    summary: 'Emphasize vendor accountability, auditability, and breach response.',
    priorityClauseTypes: ['service_levels', 'data_breach_notification', 'audit_rights', 'insurance', 'warranty_disclaimer'],
    dealBreakerClauseTypes: ['data_breach_notification', 'service_levels', 'audit_rights', 'indemnity'],
    negotiationFocus: [
      'Breach notification windows and incident cooperation',
      'Service credits/SLAs with enforceable remedies',
      'Audit and compliance rights for sensitive data handling',
    ],
    defaultThresholdHigh: 68,
    defaultThresholdMedium: 38,
  },
};

export type DealBreakerAlert = {
  clauseType: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
  recommendation: string | null;
};

export function getPlaybook(playbookId: string | null | undefined): PlaybookConfig {
  if (!playbookId) return PLAYBOOKS.startup;
  return PLAYBOOKS[playbookId as PlaybookId] ?? PLAYBOOKS.startup;
}

export function listPlaybooks(): PlaybookConfig[] {
  return Object.values(PLAYBOOKS);
}

function rankSeverity(severity: FindingInput['severity']): number {
  if (severity === 'high') return 3;
  if (severity === 'medium') return 2;
  return 1;
}

function isPotentiallyMissingProtection(finding: FindingInput): boolean {
  return finding.snippet.toLowerCase().includes('not found in reviewed text');
}

export function buildDealBreakerAlerts(findings: FindingInput[], playbook: PlaybookConfig): DealBreakerAlert[] {
  return findings
    .filter((finding) => {
      if (!playbook.dealBreakerClauseTypes.includes(finding.clauseType)) return false;
      if (finding.severity === 'high') return true;
      if (finding.severity === 'medium' && isPotentiallyMissingProtection(finding)) return true;
      return false;
    })
    .map((finding) => ({
      clauseType: finding.clauseType,
      severity: finding.severity,
      message:
        finding.severity === 'high'
          ? `${finding.clauseType.replace(/_/g, ' ')} is a deal-breaker risk for this playbook.`
          : `${finding.clauseType.replace(/_/g, ' ')} appears missing and should be negotiated before signing.`,
      recommendation: finding.recommendation,
    }));
}

export function buildPrioritizedActions(findings: FindingInput[], playbook: PlaybookConfig): string[] {
  const prioritized = findings
    .filter((finding) => finding.recommendation)
    .slice()
    .sort((a, b) => {
      const aPlaybookRank = playbook.priorityClauseTypes.indexOf(a.clauseType);
      const bPlaybookRank = playbook.priorityClauseTypes.indexOf(b.clauseType);
      const aRank = aPlaybookRank === -1 ? 999 : aPlaybookRank;
      const bRank = bPlaybookRank === -1 ? 999 : bPlaybookRank;
      if (aRank !== bRank) return aRank - bRank;
      return rankSeverity(b.severity) - rankSeverity(a.severity);
    })
    .slice(0, 6);

  return prioritized.map(
    (finding) => `${finding.clauseType.replace(/_/g, ' ')}: ${finding.recommendation}`,
  );
}

export function parseRiskThresholds(
  thresholdHighRaw: string | null,
  thresholdMediumRaw: string | null,
  playbook: PlaybookConfig,
): { high: number; medium: number } {
  const high = Number.parseInt(thresholdHighRaw ?? '', 10);
  const medium = Number.parseInt(thresholdMediumRaw ?? '', 10);

  const normalizedHigh = Number.isFinite(high) ? Math.min(95, Math.max(40, high)) : playbook.defaultThresholdHigh;
  const normalizedMedium = Number.isFinite(medium) ? Math.min(80, Math.max(20, medium)) : playbook.defaultThresholdMedium;

  if (normalizedMedium >= normalizedHigh) {
    return {
      high: normalizedHigh,
      medium: Math.max(20, normalizedHigh - 15),
    };
  }
  return { high: normalizedHigh, medium: normalizedMedium };
}
