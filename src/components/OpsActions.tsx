'use client';

import { useState } from 'react';

type DispatchResult = {
  processed: number;
  processedIds: string[];
  requeued: number;
  exhausted: number;
};

type RetentionResult = {
  deleted: number;
  failed: number;
  dryRun: boolean;
};

type PreflightCheck = {
  key: string;
  ok: boolean;
  detail: string;
};

type PreflightResult = {
  status: 'ready' | 'blocked';
  required: PreflightCheck[];
  optional: PreflightCheck[];
};

export function OpsActions() {
  const [dispatchResult, setDispatchResult] = useState<DispatchResult | null>(null);
  const [retentionResult, setRetentionResult] = useState<RetentionResult | null>(null);
  const [preflightResult, setPreflightResult] = useState<PreflightResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function dispatchJobs(maxJobs = 5) {
    setBusy('dispatch');
    setError(null);
    try {
      const res = await fetch('/api/admin/jobs/analysis/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxJobs }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? 'Dispatch failed');
      setDispatchResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Dispatch failed');
    } finally {
      setBusy(null);
    }
  }

  async function runRetention(dryRun: boolean) {
    setBusy('retention');
    setError(null);
    try {
      const res = await fetch('/api/admin/jobs/retention/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? 'Retention cleanup failed');
      setRetentionResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Retention cleanup failed');
    } finally {
      setBusy(null);
    }
  }

  async function runPreflight() {
    setBusy('preflight');
    setError(null);
    try {
      const res = await fetch('/api/admin/preflight');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? 'Preflight failed');
      setPreflightResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Preflight failed');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <h2 className="text-lg font-semibold mb-3">Admin actions</h2>
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => dispatchJobs(5)}
          className="rounded-lg bg-blue-600 text-white px-3 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          Dispatch pending jobs
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => runRetention(true)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
        >
          Retention dry run
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => runRetention(false)}
          className="rounded-lg border border-red-300 text-red-700 px-3 py-2 text-sm font-medium hover:bg-red-50 disabled:opacity-50"
        >
          Run retention cleanup
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={runPreflight}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
        >
          Run release preflight
        </button>
      </div>

      {error && <p className="text-sm text-red-600 mb-2">{error}</p>}

      {dispatchResult && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3 mb-3 text-sm">
          <div className="font-medium mb-1">Dispatch result</div>
          <div>processed: {dispatchResult.processed}</div>
          <div>requeued: {dispatchResult.requeued}</div>
          <div>exhausted: {dispatchResult.exhausted}</div>
        </div>
      )}

      {retentionResult && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3 text-sm">
          <div className="font-medium mb-1">Retention result</div>
          <div>dryRun: {String(retentionResult.dryRun)}</div>
          <div>deleted: {retentionResult.deleted}</div>
          <div>failed: {retentionResult.failed}</div>
        </div>
      )}

      {preflightResult && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3 text-sm mt-3">
          <div className="font-medium mb-1">Release preflight: {preflightResult.status}</div>
          <div className="mb-2">
            Missing required: {preflightResult.required.filter((c) => !c.ok).length}
          </div>
          <ul className="space-y-1">
            {preflightResult.required.map((c) => (
              <li key={`req-${c.key}`} className={c.ok ? 'text-green-700' : 'text-red-700'}>
                {c.ok ? 'ok' : 'missing'} - {c.key}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
