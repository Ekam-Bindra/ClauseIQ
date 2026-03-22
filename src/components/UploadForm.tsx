'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type LlmProvider = 'openai' | 'claude' | 'gemini' | 'other';

const MODEL_PRESETS: Array<{ provider: LlmProvider; model: string; label: string }> = [
  { provider: 'openai', model: 'gpt-4.1-mini', label: 'GPT-4.1 mini' },
  { provider: 'openai', model: 'gpt-4.1', label: 'GPT-4.1' },
  { provider: 'claude', model: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
  { provider: 'claude', model: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku' },
  { provider: 'gemini', model: 'google/gemini-2.0-flash-001', label: 'Gemini 2.0 Flash' },
  { provider: 'gemini', model: 'google/gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
];

const ALLOWED_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const ALLOWED_EXT = ['.pdf', '.docx'];
const DEFAULT_MAX_MB = 5;

function getExtension(name: string): string {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
}

function formatFileSize(size: number): string {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function UploadCloudIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
      <path
        d="M8.5 18.5h7.25a3.75 3.75 0 0 0 .24-7.49A5.5 5.5 0 0 0 5.9 9.42a3.5 3.5 0 0 0 2.6 9.08Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m12 7.75 2.5 2.5M12 7.75l-2.5 2.5M12 7.75V15"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M8.5 3.75h5.5l4 4v11a1.75 1.75 0 0 1-1.75 1.75h-7.5A1.75 1.75 0 0 1 7 18.75v-13A2 2 0 0 1 8.5 3.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 3.75v4h4M9.75 12h4.5M9.75 15.5h4.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`h-5 w-5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
      aria-hidden="true"
    >
      <path
        d="m6.75 9.75 5.25 5.25 5.25-5.25"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UploadForm() {
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [maxMb, setMaxMb] = useState(DEFAULT_MAX_MB);
  const [playbook, setPlaybook] = useState('startup');
  const [thresholdHigh, setThresholdHigh] = useState(70);
  const [thresholdMedium, setThresholdMedium] = useState(40);
  const [llmProvider, setLlmProvider] = useState<LlmProvider>('openai');
  const [llmModel, setLlmModel] = useState('gpt-4.1-mini');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const router = useRouter();

  const providerOptions: Array<{ value: LlmProvider; label: string }> = [
    { value: 'openai', label: 'GPT (OpenAI)' },
    { value: 'claude', label: 'Claude' },
    { value: 'gemini', label: 'Gemini' },
    { value: 'other', label: 'Other model' },
  ];

  useEffect(() => {
    fetch('/api/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((me) => {
        const mb = Number(me?.limits?.maxFileMb);
        if (Number.isFinite(mb) && mb > 0) setMaxMb(mb);
      })
      .catch(() => undefined);
  }, []);

  const validate = useCallback((f: File): string | null => {
    if (!ALLOWED_TYPES.includes(f.type) && !ALLOWED_EXT.includes(getExtension(f.name))) {
      return 'Only PDF and DOCX files are allowed.';
    }
    if (f.size > maxMb * 1024 * 1024) {
      return `File must be under ${maxMb} MB.`;
    }
    return null;
  }, [maxMb]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    setError('');
    const f = e.dataTransfer.files[0];
    if (!f) return;
    const err = validate(f);
    if (err) {
      setError(err);
      return;
    }
    setFile(f);
  }, [validate]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDrag(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setDrag(false);
  }, []);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const f = e.target.files?.[0];
    if (!f) return;
    const err = validate(f);
    if (err) {
      setError(err);
      return;
    }
    setFile(f);
  }, [validate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: form,
      });
      if (!uploadRes.ok) {
        const data = await uploadRes.json().catch(() => ({}));
        throw new Error(data.message ?? 'Upload failed');
      }
      const { documentId } = await uploadRes.json();

      const analyzeRes = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId,
          options: {
            playbook,
            thresholdHigh,
            thresholdMedium,
            llm: {
              provider: llmProvider,
              model: llmModel,
            },
          },
        }),
      });
      if (!analyzeRes.ok) {
        const data = await analyzeRes.json().catch(() => ({}));
        throw new Error(data.message ?? 'Analysis failed to start');
      }
      const { analysisId } = await analyzeRes.json();
      const qs = new URLSearchParams({
        playbook,
        thresholdHigh: String(thresholdHigh),
        thresholdMedium: String(thresholdMedium),
        llmProvider,
        llmModel,
      });
      router.push(`/dashboard/analysis/${analysisId}?${qs.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--accent-strong)' }}>
          Start analysis
        </p>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-[2rem]">Upload a contract for review</h2>
        <p className="text-sm leading-6 text-subtle md:text-[0.96rem]">
          Choose a playbook, upload the agreement, and generate a line-level contract analysis.
        </p>
      </div>

      <label className="block text-sm">
        <span className="mb-2 block font-medium">Playbook</span>
        <select
          value={playbook}
          onChange={(e) => setPlaybook(e.target.value)}
          className="input-field min-h-[52px]"
        >
          <option value="startup">Startup GTM</option>
          <option value="freelancer">Freelancer Defense</option>
          <option value="agency">Agency Margin Guard</option>
          <option value="procurement">Procurement Safety</option>
        </select>
      </label>

      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`upload-dropzone ${drag ? 'upload-dropzone-active' : ''}`}
      >
        <input
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={onInputChange}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="block cursor-pointer">
          <span
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.35rem]"
            style={{
              background: 'color-mix(in oklab, var(--accent-soft) 68%, var(--surface) 32%)',
              color: 'var(--accent-strong)',
            }}
          >
            <UploadCloudIcon />
          </span>
          <div className="mt-5 space-y-2">
            <p className="text-xl font-semibold tracking-tight md:text-2xl">Drag and drop your contract</p>
            <p className="text-base text-subtle">
              or <span className="font-semibold" style={{ color: 'var(--accent)' }}>browse from your device</span>
            </p>
            <p className="mx-auto max-w-md text-sm leading-6 text-subtle">
              ClauseGuard extracts clauses, flags risk, and prepares negotiation guidance.
            </p>
          </div>
        </label>
      </div>

      {file && (
        <div className="upload-meta-row">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl"
              style={{
                background: 'color-mix(in oklab, var(--accent-soft) 64%, var(--surface) 36%)',
                color: 'var(--accent-strong)',
              }}
            >
              <DocumentIcon />
            </span>
            <div>
              <p className="text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-subtle">{formatFileSize(file.size)} ready for analysis</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFile(null)}
            className="text-sm font-medium transition-colors hover:opacity-80"
            style={{ color: 'var(--accent-strong)' }}
          >
            Remove
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 text-xs font-medium text-subtle">
        <span className="pill">PDF or DOCX</span>
        <span
          className="inline-flex items-center rounded-full px-3 py-1"
          style={{
            background: 'color-mix(in oklab, var(--surface-soft) 86%, var(--surface) 14%)',
            border: '1px solid color-mix(in oklab, var(--border) 76%, transparent)',
          }}
        >
          Max {maxMb} MB
        </span>
      </div>

      {error && (
        <div
          className="rounded-2xl px-4 py-3 text-sm"
          style={{
            background: 'color-mix(in oklab, var(--danger) 10%, var(--surface) 90%)',
            border: '1px solid color-mix(in oklab, var(--danger) 26%, transparent)',
            color: 'var(--danger)',
          }}
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="advanced-panel">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/60 dark:bg-zinc-900/40">
            <div className="h-full w-1/2 animate-pulse rounded-full" style={{ background: 'var(--accent)' }} />
          </div>
          <p className="mt-3 text-xs text-subtle">Uploading and starting analysis…</p>
        </div>
      )}

      <button
        type="submit"
        disabled={!file || loading}
        className="btn-primary-hero"
      >
        {loading ? 'Uploading and starting analysis…' : 'Analyze contract'}
      </button>

      <div className="space-y-3">
        <button
          type="button"
          aria-expanded={advancedOpen}
          aria-controls="advanced-analysis-options"
          onClick={() => setAdvancedOpen((current) => !current)}
          className="upload-meta-row w-full text-left transition-colors hover:opacity-95"
        >
          <div>
            <p className="text-sm font-semibold">Advanced analysis options</p>
            <p className="mt-1 text-xs leading-5 text-subtle">Thresholds, AI provider, and model configuration.</p>
          </div>
          <span className="text-subtle">
            <ChevronIcon open={advancedOpen} />
          </span>
        </button>

        {advancedOpen && (
          <div id="advanced-analysis-options" className="advanced-panel">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-2 block font-medium">Deal-breaker high score</span>
                <input
                  type="number"
                  min={40}
                  max={95}
                  value={thresholdHigh}
                  onChange={(e) => setThresholdHigh(Number(e.target.value))}
                  className="input-field min-h-[52px]"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-2 block font-medium">Medium risk score</span>
                <input
                  type="number"
                  min={20}
                  max={80}
                  value={thresholdMedium}
                  onChange={(e) => setThresholdMedium(Number(e.target.value))}
                  className="input-field min-h-[52px]"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-2 block font-medium">AI bot</span>
                <select
                  value={llmProvider}
                  onChange={(e) => {
                    const nextProvider = e.target.value as LlmProvider;
                    setLlmProvider(nextProvider);
                    const preset = MODEL_PRESETS.find((item) => item.provider === nextProvider);
                    if (preset) setLlmModel(preset.model);
                  }}
                  className="input-field min-h-[52px]"
                >
                  {providerOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>

              <label className="block text-sm">
                <span className="mb-2 block font-medium">Model ID</span>
                <input
                  value={llmModel}
                  onChange={(e) => setLlmModel(e.target.value)}
                  className="input-field min-h-[52px]"
                  placeholder="gpt-4.1-mini"
                />
                <span className="mt-2 block text-xs leading-5 text-subtle">
                  Tip: use a provider-compatible model id, for example `anthropic/claude-3.5-sonnet`.
                </span>
              </label>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
