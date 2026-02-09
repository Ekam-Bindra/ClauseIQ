'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type HistoryItem = {
  id: string;
  documentId: string;
  filename: string;
  riskScore: number | null;
  createdAt: string;
};

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/history');
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      setItems(data.analyses ?? []);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">History</h1>
      <p className="text-zinc-600 dark:text-zinc-400 mb-6">
        Past analyses. Click to open the full report.
      </p>
      {items.length === 0 ? (
        <p className="text-zinc-500">No analyses yet. <Link href="/dashboard" className="text-blue-600 hover:underline">Upload a contract</Link> to get started.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((a) => (
            <li key={a.id}>
              <Link
                href={`/dashboard/results/${a.id}`}
                className="block rounded-lg border border-zinc-200 dark:border-zinc-700 p-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              >
                <span className="font-medium">{a.filename || 'Untitled'}</span>
                <span className="mx-2 text-zinc-400">·</span>
                <span className="text-zinc-500">
                  {a.riskScore != null ? `Risk ${a.riskScore}/100` : '—'}
                </span>
                <span className="mx-2 text-zinc-400">·</span>
                <span className="text-zinc-500 text-sm">
                  {new Date(a.createdAt).toLocaleDateString()}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
