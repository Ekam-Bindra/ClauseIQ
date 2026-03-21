export const LLM_PROVIDER_VALUES = ['openai', 'claude', 'gemini', 'other'] as const;

export type LlmProvider = (typeof LLM_PROVIDER_VALUES)[number];

export type LlmSelection = {
  provider: LlmProvider;
  model: string;
};

export const DEFAULT_MODELS: Record<LlmProvider, string> = {
  openai: process.env.OPENAI_MODEL_PRIMARY ?? process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
  claude: process.env.CLAUDE_MODEL ?? 'anthropic/claude-3.5-sonnet',
  gemini: process.env.GEMINI_MODEL ?? 'google/gemini-2.0-flash-001',
  other: process.env.CUSTOM_LLM_MODEL ?? process.env.OPENAI_MODEL_PRIMARY ?? 'gpt-4.1-mini',
};

export const MODEL_PRESETS: Array<{ provider: LlmProvider; model: string; label: string }> = [
  { provider: 'openai', model: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
  { provider: 'openai', model: 'gpt-4.1', label: 'GPT-4.1' },
  { provider: 'claude', model: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
  { provider: 'claude', model: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku' },
  { provider: 'gemini', model: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash' },
  { provider: 'gemini', model: 'google/gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
];

export function isValidProvider(value: unknown): value is LlmProvider {
  return typeof value === 'string' && (LLM_PROVIDER_VALUES as readonly string[]).includes(value);
}

export function sanitizeModel(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (!/^[a-zA-Z0-9._:/-]{2,120}$/.test(trimmed)) return fallback;
  return trimmed;
}

export function normalizeSelection(input?: { provider?: unknown; model?: unknown } | null): LlmSelection {
  const provider: LlmProvider = isValidProvider(input?.provider) ? input.provider : 'openai';
  return {
    provider,
    model: sanitizeModel(input?.model, DEFAULT_MODELS[provider]),
  };
}
