'use client';

import { useState, useCallback, useEffect } from 'react';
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
    if (!ALLOWED_TYPES.includes(f.type) && !ALLOWED_EXT.includes(getExtension(f.name)))
      return 'Only PDF and DOCX files are allowed.';
    if (f.size > maxMb * 1024 * 1024)
      return `File must be under ${maxMb} MB.`;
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-2">
        <div className="surface-card-soft p-3 text-sm">
          <div className="font-semibold mb-1">1. Upload</div>
          <div className="text-subtle">Drop your lease, MSA, or services contract.</div>
        </div>
        <div className="surface-card-soft p-3 text-sm">
          <div className="font-semibold mb-1">2. Analyze</div>
          <div className="text-subtle">AI scores risk and detects risky clauses.</div>
        </div>
        <div className="surface-card-soft p-3 text-sm">
          <div className="font-semibold mb-1">3. Review</div>
          <div className="text-subtle">See line-level references and recommendations.</div>
        </div>
      </div>
      <div className="surface-card-soft p-4 grid md:grid-cols-3 gap-3">
        <label className="text-sm">
          <span className="block text-subtle mb-1">Playbook</span>
          <select
            value={playbook}
            onChange={(e) => setPlaybook(e.target.value)}
            className="input-field"
          >
            <option value="startup">Startup GTM</option>
            <option value="freelancer">Freelancer Defense</option>
            <option value="agency">Agency Margin Guard</option>
            <option value="procurement">Procurement Safety</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-subtle mb-1">Deal-breaker high score</span>
          <input
            type="number"
            min={40}
            max={95}
            value={thresholdHigh}
            onChange={(e) => setThresholdHigh(Number(e.target.value))}
            className="input-field"
          />
        </label>
        <label className="text-sm">
          <span className="block text-subtle mb-1">Medium risk score</span>
          <input
            type="number"
            min={20}
            max={80}
            value={thresholdMedium}
            onChange={(e) => setThresholdMedium(Number(e.target.value))}
            className="input-field"
          />
        </label>
      </div>
      <div className="surface-card-soft p-4 grid md:grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="block text-subtle mb-1">AI bot</span>
          <select
            value={llmProvider}
            onChange={(e) => {
              const nextProvider = e.target.value as LlmProvider;
              setLlmProvider(nextProvider);
              const preset = MODEL_PRESETS.find((item) => item.provider === nextProvider);
              if (preset) setLlmModel(preset.model);
            }}
            className="input-field"
          >
            {providerOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-subtle mb-1">Model ID</span>
          <input
            value={llmModel}
            onChange={(e) => setLlmModel(e.target.value)}
            className="input-field"
            placeholder="gpt-4.1-mini"
          />
          <span className="mt-1 block text-xs text-subtle">
            Tip: use a provider-compatible model id (for example `anthropic/claude-3.5-sonnet`).
          </span>
        </label>
      </div>
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
          drag ? 'bg-teal-50/70 dark:bg-teal-900/20' : ''
        }`}
        style={{ borderColor: drag ? 'var(--accent)' : 'var(--border)', background: drag ? 'var(--accent-soft)' : 'var(--surface-soft)' }}
      >
        <input
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={onInputChange}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer block">
          <span className="text-subtle">
            Drag and drop your contract here, or <span className="font-semibold" style={{ color: 'var(--accent)' }}>browse</span>
          </span>
          <p className="mt-1 text-sm text-subtle">PDF or DOCX, max {maxMb} MB</p>
        </label>
        {file && (
          <p className="mt-3 text-sm font-medium">
            Selected: {file.name}
          </p>
        )}
      </div>
      {error && <p className="text-sm" style={{ color: 'var(--danger)' }}>{error}</p>}
      {loading && (
        <div className="surface-card-soft p-3">
          <div className="h-2 w-full rounded-full bg-white/60 dark:bg-zinc-900/40 overflow-hidden">
            <div className="h-full w-1/2 animate-pulse" style={{ background: 'var(--accent)' }} />
          </div>
          <p className="mt-2 text-xs text-subtle">Uploading and queueing analysis…</p>
        </div>
      )}
      <button
        type="submit"
        disabled={!file || loading}
        className="btn-primary"
      >
        {loading ? 'Uploading & starting analysis…' : 'Analyze contract'}
      </button>
    </form>
  );
}
