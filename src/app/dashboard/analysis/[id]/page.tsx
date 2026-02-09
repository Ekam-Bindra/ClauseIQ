'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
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
  const id = params.id as string;
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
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
            router.replace(`/dashboard/results/${id}`);
            return;
          }
          if (data.status === 'failed') {
            setError(data.errorMessage ?? 'Analysis failed');
            return;
          }
          setTimeout(poll, 3000);
        }
      } catch {
        if (!cancelled) setError('Network error');
        return;
      }
    };
    poll();
    return () => { cancelled = true; };
  }, [id, router]);

  if (error) {
    return (
      <div className="max-w-md">
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        <Link href="/dashboard" className="text-blue-600 hover:underline">
          Back to upload
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md text-center">
      <div className="inline-block h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
      <h2 className="text-xl font-semibold mb-1">
        {status ? LABELS[status] : 'Starting…'}
      </h2>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm">
        This usually takes 30–90 seconds. Don’t close this page.
      </p>
      <Link href="/dashboard" className="mt-6 inline-block text-sm text-zinc-500 hover:text-zinc-700">
        Cancel and go back
      </Link>
    </div>
  );
}
