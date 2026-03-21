import OpenAI from 'openai';
import { z } from 'zod';
import { LlmProvider, normalizeSelection } from '@/lib/analysis/model-selection';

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
  'assignment',
  'warranty_disclaimer',
  'service_levels',
  'audit_rights',
  'change_of_control',
  'insurance',
  'force_majeure',
  'acceptance_criteria',
  'data_breach_notification',
];

const CRITICAL_TYPES = [
  'termination',
  'indemnity',
  'limitation_of_liability',
  'ip_ownership',
  'payment_late_fees',
  'data_usage_sharing',
  'governing_law_venue',
] as const;

const PRIMARY_SYSTEM_PROMPT = `You are a senior contract risk analyst.
Task: extract risky clauses from a contract chunk.

Allowed clause types (snake_case only):
${CLAUSE_TYPES.join(', ')}

Risk rubric:
- high: one-sided obligations, uncapped exposure, hidden renewal/lock-in, broad data/IP transfer, or severe legal disadvantage
- medium: material ambiguity, partially one-sided terms, weak protections, or operational/legal friction
- low: acceptable baseline with minor risk
- missing: critical protection appears absent in context

Return only valid JSON:
{ "findings": [ { "clause_type", "risk_level", "evidence", "explanation", "negotiation_suggestion" }, ... ] }

Rules:
- evidence must be a short exact quote when available
- keep explanation and negotiation_suggestion concise and actionable
- do not invent clause text`;

const SYNTHESIS_SYSTEM_PROMPT = `You are a principal contracts counsel.
Given candidate findings extracted from chunks, produce a final calibrated risk set.

Requirements:
- keep clause_type within allowed taxonomy
- deduplicate semantically overlapping findings
- escalate/de-escalate risk levels based on overall context
- ensure critical missing protections are represented with risk_level "missing" if absent
- keep evidence concise and grounded in provided material

Return only valid JSON with shape:
{ "findings": [ { "clause_type", "risk_level", "evidence", "explanation", "negotiation_suggestion" }, ... ] }`;

const MAX_CHARS = parseInt(process.env.ANALYSIS_CHUNK_CHARS ?? '8000', 10);
const OVERLAP_CHARS = parseInt(process.env.ANALYSIS_CHUNK_OVERLAP_CHARS ?? '800', 10);
const MAX_CHUNKS = parseInt(process.env.ANALYSIS_MAX_CHUNKS ?? '4', 10);
const CHUNK_CONCURRENCY = Math.max(1, parseInt(process.env.ANALYSIS_CHUNK_CONCURRENCY ?? '3', 10));
const REQUEST_TIMEOUT_MS = Math.max(3000, parseInt(process.env.ANALYSIS_LLM_TIMEOUT_MS ?? '25000', 10));
const LLM_MAX_RETRIES = Math.max(0, parseInt(process.env.ANALYSIS_LLM_MAX_RETRIES ?? '2', 10));
const LLM_RETRY_BACKOFF_MS = Math.max(100, parseInt(process.env.ANALYSIS_LLM_RETRY_BACKOFF_MS ?? '600', 10));
const PRIMARY_MODEL = process.env.OPENAI_MODEL_PRIMARY ?? process.env.OPENAI_MODEL ?? 'gpt-4.1-mini';
const SYNTHESIS_ENABLED = (process.env.ANALYSIS_SYNTHESIS_ENABLED ?? 'true').toLowerCase() === 'true';
const SYNTHESIS_TEXT_MAX = Math.max(2000, parseInt(process.env.ANALYSIS_SYNTHESIS_TEXT_MAX_CHARS ?? '18000', 10));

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

const CRITICAL_KEYWORDS: Record<(typeof CRITICAL_TYPES)[number], string[]> = {
  termination: ['terminate', 'termination'],
  indemnity: ['indemn', 'hold harmless'],
  limitation_of_liability: ['limitation of liability', 'liability cap'],
  ip_ownership: ['intellectual property', 'ip ownership', 'work made for hire'],
  payment_late_fees: ['late fee', 'payment terms', 'invoic'],
  data_usage_sharing: ['data use', 'data sharing', 'personal data', 'processing'],
  governing_law_venue: ['governing law', 'venue', 'jurisdiction'],
};

function shouldUseMockAnalysis(apiKey?: string): boolean {
  if ((process.env.MOCK_ANALYSIS_MODE ?? '').toLowerCase() === 'true') return true;
  const key = apiKey ?? process.env.OPENAI_API_KEY ?? '';
  if (!key) return true;
  if (key.trim() === 'sk-...') return true;
  return false;
}

function mockDetectClauses(text: string): ClauseFinding[] {
  const source = text.toLowerCase();
  const findings: ClauseFinding[] = [];
  const maybePush = (
    clauseType: string,
    needle: string,
    riskLevel: ClauseFinding['riskLevel'],
    recommendation: string,
  ) => {
    const idx = source.indexOf(needle);
    if (idx === -1) return;
    const evidence = text.slice(Math.max(0, idx - 60), Math.min(text.length, idx + 140)).trim();
    findings.push({
      clauseType,
      riskLevel,
      evidence: evidence || needle,
      explanation: `${clauseType.replace(/_/g, ' ')} language detected.`,
      negotiationSuggestion: recommendation,
    });
  };

  maybePush('termination', 'termination', 'medium', 'Ask for clear termination notice and cure periods.');
  maybePush('auto_renewal', 'auto renew', 'high', 'Request opt-in renewal or shorter renewal terms.');
  maybePush('indemnity', 'indemnif', 'high', 'Narrow indemnity scope and cap your exposure.');
  maybePush('limitation_of_liability', 'limitation of liability', 'medium', 'Ensure liability caps are mutual and reasonable.');
  maybePush('payment_late_fees', 'late fee', 'medium', 'Negotiate lower late fees and grace periods.');
  maybePush('confidentiality', 'confidential', 'low', 'Clarify exceptions and duration of confidentiality.');

  return findings;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(error: unknown): boolean {
  const message = String(error ?? '').toLowerCase();
  if (message.includes('timeout') || message.includes('timed out')) return true;
  if (message.includes('rate limit') || message.includes('429')) return true;
  if (message.includes('ecconnreset') || message.includes('network')) return true;
  if (message.includes('5') && message.includes('status')) return true;
  return false;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt >= LLM_MAX_RETRIES || !isTransientError(error)) break;
      await sleep(LLM_RETRY_BACKOFF_MS * (attempt + 1));
    }
  }
  throw lastError;
}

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

function mapFindings(rawFindings: z.infer<typeof findingSchema>[]): ClauseFinding[] {
  return rawFindings.map((f) => ({
    clauseType: normalizeClauseType(f.clause_type),
    riskLevel: f.risk_level,
    evidence: f.evidence,
    explanation: f.explanation,
    negotiationSuggestion: f.negotiation_suggestion,
    page: f.page,
  }));
}

async function detectChunk(openai: OpenAI, model: string, chunk: string, index: number, total: number): Promise<ClauseFinding[]> {
  const response = await withRetry(() => openai.chat.completions.create(
    {
      model,
      messages: [
        { role: 'system', content: PRIMARY_SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Chunk ${index + 1}/${total}. Analyze this contract text and return JSON findings:\n\n${chunk}`,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    },
    { timeout: REQUEST_TIMEOUT_MS },
  ));
  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error('Model returned empty response');
  const parsed = responseSchema.parse(JSON.parse(raw));
  return mapFindings(parsed.findings);
}

function injectCriticalMissingFindings(text: string, findings: ClauseFinding[]): ClauseFinding[] {
  const lower = text.toLowerCase();
  const existing = new Set(findings.map((f) => f.clauseType));
  const injected: ClauseFinding[] = [];
  for (const clauseType of CRITICAL_TYPES) {
    if (existing.has(clauseType)) continue;
    const keys = CRITICAL_KEYWORDS[clauseType] ?? [];
    const seen = keys.some((k) => lower.includes(k));
    if (!seen) {
      injected.push({
        clauseType,
        riskLevel: 'missing',
        evidence: 'Not found in reviewed text.',
        explanation: `${clauseType.replace(/_/g, ' ')} protection appears absent.`,
        negotiationSuggestion: `Request explicit ${clauseType.replace(/_/g, ' ')} language with balanced protections.`,
      });
    }
  }
  return [...findings, ...injected];
}

async function synthesizeFindings(openai: OpenAI, synthesisModel: string, text: string, findings: ClauseFinding[]): Promise<ClauseFinding[]> {
  const synthesisPayload = {
    allowed_clause_types: CLAUSE_TYPES,
    critical_clause_types: CRITICAL_TYPES,
    candidate_findings: findings,
    contract_excerpt: text.slice(0, SYNTHESIS_TEXT_MAX),
  };
  const response = await withRetry(() => openai.chat.completions.create(
    {
      model: synthesisModel,
      messages: [
        { role: 'system', content: SYNTHESIS_SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify(synthesisPayload) },
      ],
      response_format: { type: 'json_object' },
      temperature: 0,
    },
    { timeout: REQUEST_TIMEOUT_MS },
  ));
  const raw = response.choices[0]?.message?.content;
  if (!raw) throw new Error('Synthesis returned empty response');
  const parsed = responseSchema.parse(JSON.parse(raw));
  return mapFindings(parsed.findings);
}

function getProviderSettings(provider: LlmProvider): { apiKey: string; baseURL?: string } {
  switch (provider) {
    case 'claude':
      return {
        apiKey: process.env.CLAUDE_API_KEY ?? process.env.OPENROUTER_API_KEY ?? '',
        baseURL: process.env.CLAUDE_BASE_URL ?? process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
      };
    case 'gemini':
      return {
        apiKey: process.env.GEMINI_API_KEY ?? process.env.OPENROUTER_API_KEY ?? '',
        baseURL: process.env.GEMINI_BASE_URL ?? process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
      };
    case 'other':
      return {
        apiKey: process.env.CUSTOM_LLM_API_KEY ?? process.env.OPENROUTER_API_KEY ?? process.env.OPENAI_API_KEY ?? '',
        baseURL: process.env.CUSTOM_LLM_BASE_URL ?? process.env.OPENROUTER_BASE_URL ?? process.env.OPENAI_BASE_URL ?? 'https://openrouter.ai/api/v1',
      };
    case 'openai':
    default:
      return {
        apiKey: process.env.OPENAI_API_KEY ?? '',
        baseURL: process.env.OPENAI_BASE_URL,
      };
  }
}

function getProviderSynthesisModel(provider: LlmProvider, primaryModel: string): string {
  if (provider === 'claude') return process.env.CLAUDE_MODEL_SYNTHESIS ?? primaryModel;
  if (provider === 'gemini') return process.env.GEMINI_MODEL_SYNTHESIS ?? primaryModel;
  if (provider === 'other') return process.env.CUSTOM_LLM_MODEL_SYNTHESIS ?? primaryModel;
  return process.env.OPENAI_MODEL_SYNTHESIS ?? primaryModel;
}

export async function detectClauses(
  text: string,
  requestedLlm?: { provider?: unknown; model?: unknown },
): Promise<ClauseFinding[]> {
  const selected = normalizeSelection(requestedLlm);
  const providerSettings = getProviderSettings(selected.provider);
  const primaryModel = selected.model || PRIMARY_MODEL;
  const synthesisModel = getProviderSynthesisModel(selected.provider, primaryModel);

  if (shouldUseMockAnalysis(providerSettings.apiKey)) {
    return injectCriticalMissingFindings(text, mockDetectClauses(text));
  }

  const openai = new OpenAI({
    apiKey: providerSettings.apiKey,
    baseURL: providerSettings.baseURL,
  });
  const chunks = splitIntoChunks(text);
  const allFindings: ClauseFinding[] = [];
  for (let i = 0; i < chunks.length; i += CHUNK_CONCURRENCY) {
    const group = chunks.slice(i, i + CHUNK_CONCURRENCY);
    const groupResults = await Promise.allSettled(
      group.map((chunk, offset) => detectChunk(openai, primaryModel, chunk, i + offset, chunks.length)),
    );
    for (const result of groupResults) {
      if (result.status === 'fulfilled') {
        allFindings.push(...result.value);
      }
    }
  }
  if (allFindings.length === 0) return injectCriticalMissingFindings(text, mockDetectClauses(text));

  const merged = mergeFindings(allFindings);
  const enriched = injectCriticalMissingFindings(text, merged);
  if (!SYNTHESIS_ENABLED) return mergeFindings(enriched);

  try {
    const synthesized = await synthesizeFindings(openai, synthesisModel, text, enriched);
    return mergeFindings(injectCriticalMissingFindings(text, synthesized));
  } catch {
    return mergeFindings(enriched);
  }
}
