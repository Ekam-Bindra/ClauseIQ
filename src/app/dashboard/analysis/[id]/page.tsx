'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

type Status = 'pending' | 'extracting' | 'analyzing' | 'completed' | 'failed';

const LABELS: Record<Status, string> = {
  pending: 'Queued…',
  extracting: 'Extracting text…',
  analyzing: 'Analyzing clauses…',
  completed: 'Done',
  failed: 'Analysis failed',
};

export default function AnalysisPollingPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let currentDelayMs = 3000;
    const poll = async () => {
      try {
        const res = await fetch(`/api/analysis/${id}`);
        if (!res.ok) {
          if (!cancelled) setError('Could not load analysis');
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setStatus(data.status);
          if (data.status === 'completed') {
            const qs = searchParams.toString();
            router.replace(qs ? `/dashboard/results/${id}?${qs}` : `/dashboard/results/${id}`);
            return;
          }
          if (data.status === 'failed') {
            setError(data.errorMessage ?? 'Analysis failed');
            return;
          }
          currentDelayMs = Math.min(8000, Math.max(2000, currentDelayMs + 500));
          setTimeout(poll, currentDelayMs);
        }
      } catch {
        if (!cancelled) setError('Network error');
        return;
      }
    };
    poll();
    return () => { cancelled = true; };
  }, [id, router, searchParams]);

  if (error) {
    const canRetry = status === 'failed';
    const retry = async () => {
      setRetrying(true);
      setError(null);
      try {
        const res = await fetch(`/api/analysis/${id}/retry`, { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.message ?? 'Retry failed');
          setRetrying(false);
          return;
        }
        setStatus('pending');
        setRetrying(false);
        setTimeout(() => window.location.reload(), 300);
      } catch {
        setError('Retry failed');
        setRetrying(false);
      }
    };

    return (
      <div className="max-w-md">
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        {canRetry && (
          <button
            type="button"
            onClick={retry}
            disabled={retrying}
            className="mb-4 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {retrying ? 'Retrying…' : 'Retry analysis'}
          </button>
        )}
        <Link href="/dashboard" className="text-blue-600 hover:underline">
          Back to upload
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto surface-card p-8 text-center">
      <div className="inline-block h-9 w-9 border-2 border-t-transparent rounded-full animate-spin mb-4" style={{ borderColor: 'var(--accent)' }} />
      <h2 className="text-2xl font-semibold mb-1">{status ? LABELS[status] : 'Starting…'}</h2>
      <p className="text-subtle text-sm">This usually takes 30–90 seconds. Don’t close this page.</p>
      <div className="mt-6 grid sm:grid-cols-3 gap-2 text-xs">
        <div className={`surface-card-soft p-3 ${status === 'extracting' || status === 'analyzing' || status === 'completed' ? 'ring-1' : ''}`} style={{ ['--tw-ring-color' as never]: 'var(--accent-soft)' }}>
          Extract text
        </div>
        <div className={`surface-card-soft p-3 ${status === 'analyzing' || status === 'completed' ? 'ring-1' : ''}`} style={{ ['--tw-ring-color' as never]: 'var(--accent-soft)' }}>
          Analyze clauses
        </div>
        <div className={`surface-card-soft p-3 ${status === 'completed' ? 'ring-1' : ''}`} style={{ ['--tw-ring-color' as never]: 'var(--accent-soft)' }}>
          Build report
        </div>
      </div>
      {Date.now() - startedAt > 60000 && (
        <p className="mt-3 text-xs text-subtle">
          This is taking longer than usual. The job is still running safely in the background.
        </p>
      )}
      <Link href="/dashboard" className="mt-6 inline-block text-sm text-subtle hover:underline">
        Cancel and go back
      </Link>
    </div>
  );
}
