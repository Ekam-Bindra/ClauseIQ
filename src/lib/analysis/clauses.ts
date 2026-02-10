import OpenAI from 'openai';
import { z } from 'zod';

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
- risk_level: "high" | "medium" | "low" | "missing"
- evidence: exact quote from the document (short)
- explanation: one sentence why it matters
- negotiation_suggestion: one sentence suggestion for the signer
If a clause type is missing from the document, you may omit it or add a finding with evidence "Not found" and risk_level "low".
Return only valid JSON: { "findings": [ { "clause_type", "risk_level", "evidence", "explanation", "negotiation_suggestion" }, ... ] }`;

const MAX_CHARS = parseInt(process.env.ANALYSIS_CHUNK_CHARS ?? '12000', 10);
const OVERLAP_CHARS = parseInt(process.env.ANALYSIS_CHUNK_OVERLAP_CHARS ?? '1200', 10);
const MAX_CHUNKS = parseInt(process.env.ANALYSIS_MAX_CHUNKS ?? '8', 10);
const MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

const findingSchema = z.object({
  clause_type: z.string().min(1),
  risk_level: z.enum(['high', 'medium', 'low', 'missing']),
  evidence: z.string(),
  explanation: z.string(),
  negotiation_suggestion: z.string(),
  page: z.number().int().positive().optional(),
});

const responseSchema = z.object({
  findings: z.array(findingSchema),
});

export type ClauseFinding = {
  clauseType: string;
  riskLevel: 'high' | 'medium' | 'low' | 'missing';
  evidence: string;
  explanation: string;
  negotiationSuggestion: string;
  page?: number;
};

function normalizeClauseType(input: string): string {
  const normalized = input.trim().toLowerCase().replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '');
  return CLAUSE_TYPES.includes(normalized) ? normalized : 'other';
}

function splitIntoChunks(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length && chunks.length < MAX_CHUNKS) {
    const end = Math.min(text.length, start + MAX_CHARS);
    chunks.push(text.slice(start, end));
    if (end >= text.length) break;
    start = Math.max(0, end - OVERLAP_CHARS);
  }
  return chunks;
}

function riskRank(level: ClauseFinding['riskLevel']): number {
  if (level === 'high') return 4;
  if (level === 'missing') return 3;
  if (level === 'medium') return 2;
  return 1;
}

function mergeFindings(findings: ClauseFinding[]): ClauseFinding[] {
  const byKey = new Map<string, ClauseFinding>();
  for (const finding of findings) {
    const key = `${finding.clauseType}|${finding.evidence.trim().toLowerCase()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, finding);
      continue;
    }
    if (riskRank(finding.riskLevel) > riskRank(existing.riskLevel)) {
      byKey.set(key, finding);
    }
  }
  return Array.from(byKey.values());
}

async function detectChunk(openai: OpenAI, chunk: string): Promise<ClauseFinding[]> {
  const response = await openai.chat.completions.create({
    model: MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Analyze this contract text and return the JSON findings:\n\n${chunk}` },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.2,
  });
  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error('Model returned empty response');
  const parsed = responseSchema.parse(JSON.parse(raw));
  return parsed.findings.map((f) => ({
    clauseType: normalizeClauseType(f.clause_type),
    riskLevel: f.risk_level,
    evidence: f.evidence,
    explanation: f.explanation,
    negotiationSuggestion: f.negotiation_suggestion,
    page: f.page,
  }));
}

export async function detectClauses(text: string): Promise<ClauseFinding[]> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const chunks = splitIntoChunks(text);
  const allFindings: ClauseFinding[] = [];
  for (const chunk of chunks) {
    const findings = await detectChunk(openai, chunk);
    allFindings.push(...findings);
  }
  return mergeFindings(allFindings);
}
