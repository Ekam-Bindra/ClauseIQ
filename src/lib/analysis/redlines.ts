type RedlineInput = {
  clauseType: string;
  severity: 'high' | 'medium' | 'low';
  recommendation: string | null;
};

const CLAUSE_DRAFTS: Record<string, string> = {
  indemnity: 'Each party will indemnify the other only for third-party claims arising from its own negligence, willful misconduct, or breach of this agreement, with aggregate indemnity capped at fees paid in the prior 12 months.',
  limitation_of_liability: 'Except for confidentiality breaches, IP infringement, and unpaid fees, each party’s total liability under this agreement is limited to the total fees paid or payable in the 12 months before the claim.',
  termination: 'Either party may terminate for material breach if the breach is not cured within 30 days of written notice. Customer may terminate for convenience with 30 days written notice.',
  auto_renewal: 'Any renewal requires written opt-in by both parties at least 30 days before term end; absent written consent, the agreement expires at the end of the current term.',
  payment_late_fees: 'Invoices are due net 30. Late charges may not exceed 1.0% per month (or the legal maximum), and provider must give a 10-day cure period before suspension.',
  ip_ownership: 'Customer owns pre-existing IP and data; provider owns pre-existing tools and know-how. Deliverables transfer only upon full payment, with provider retaining rights in reusable components.',
  data_usage_sharing: 'Vendor may process customer data solely to deliver services and may not sell, share, or use customer data for model training without explicit written consent.',
  governing_law_venue: 'This agreement is governed by the laws of the customer’s principal state, and disputes will be resolved in state or federal courts located there.',
  confidentiality: 'Confidential information may be used only to perform this agreement, with standard exclusions and a survival period of at least 3 years after termination.',
  assignment: 'Neither party may assign this agreement without prior written consent, except to a successor in a merger or sale of substantially all assets with notice.',
  service_levels: 'Vendor will meet monthly uptime SLA of 99.9%, with service credits for failures and termination right for repeated SLA breaches over two consecutive months.',
  data_breach_notification: 'Vendor must notify customer of any confirmed security incident affecting customer data within 72 hours and provide reasonable remediation cooperation.',
  acceptance_criteria: 'Deliverables are deemed accepted if not rejected against objective acceptance criteria within 10 business days of delivery.',
};

export function buildRedlineText(input: RedlineInput): string {
  const base = CLAUSE_DRAFTS[input.clauseType];
  if (base) return base;

  const fallback =
    input.recommendation
    ?? `Revise ${input.clauseType.replace(/_/g, ' ')} to be mutual, limited, and clearly scoped.`;

  return `Proposed revision: ${fallback}`;
}

export function buildRedlineBlocks(findings: RedlineInput[]): Array<{ clauseType: string; text: string }> {
  return findings
    .filter((f) => f.severity !== 'low')
    .slice(0, 8)
    .map((f) => ({
      clauseType: f.clauseType,
      text: buildRedlineText(f),
    }));
}
