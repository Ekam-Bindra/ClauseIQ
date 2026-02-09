import OpenAI from 'openai';

const CLAUSE_TYPES = [
  'termination',
  'auto_renewal',
  'indemnity',
  'limitation_of_liability',
  'governing_law_venue',
  'arbitration',
  'confidentiality',
  'ip_ownership',
  'payment_late_fees',
  'data_usage_sharing',
  'exclusivity',
  'non_solicit_non_compete',
];

const SYSTEM_PROMPT = `You are a contract analyst. Extract clauses that match these types exactly (use snake_case): ${CLAUSE_TYPES.join(', ')}.
For each clause found, return:
- clause_type: one of the types above
- risk_level: "high" | "medium" | "low"
- evidence: exact quote from the document (short)
- explanation: one sentence why it matters
- negotiation_suggestion: one sentence suggestion for the signer
If a clause type is missing from the document, you may omit it or add a finding with evidence "Not found" and risk_level "low".
Return only valid JSON: { "findings": [ { "clause_type", "risk_level", "evidence", "explanation", "negotiation_suggestion" }, ... ] }`;

const MAX_CHARS = 12000;

export type ClauseFinding = {
  clauseType: string;
  riskLevel: string;
  evidence: string;
  explanation: string;
  negotiationSuggestion: string;
  page?: number;
};

export async function detectClauses(text: string): Promise<ClauseFinding[]> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const chunk = text.slice(0, MAX_CHARS);
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Analyze this contract text and return the JSON findings:\n\n${chunk}` },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.2,
  });
  const raw = response.choices[0]?.message?.content;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed.findings) ? parsed.findings : [];
    return list.map((f: any) => ({
      clauseType: String(f.clause_type ?? f.clauseType ?? 'unknown').replace(/\s+/g, '_'),
      riskLevel: f.risk_level ?? f.riskLevel ?? 'medium',
      evidence: String(f.evidence ?? ''),
      explanation: String(f.explanation ?? ''),
      negotiationSuggestion: String(f.negotiation_suggestion ?? f.negotiationSuggestion ?? ''),
      page: typeof f.page === 'number' ? f.page : undefined,
    }));
  } catch {
    return [];
  }
}
