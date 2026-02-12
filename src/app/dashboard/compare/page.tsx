'use client';

import { useEffect, useMemo, useState } from 'react';

type HistoryItem = {
  id: string;
  documentId: string;
  filename: string;
  riskScore: number | null;
  createdAt: string;
};

type ClauseDelta = {
  clauseType: string;
  from: 'high' | 'medium' | 'low' | null;
  to: 'high' | 'medium' | 'low' | null;
  direction: 'added' | 'removed' | 'worsened' | 'improved' | 'unchanged';
  recommendation: string | null;
};

type CompareResponse = {
  baseline: { id: string; filename: string; createdAt: string; riskScore: number | null };
  candidate: { id: string; filename: string; createdAt: string; riskScore: number | null };
  scoreDelta: number;
  summary: { worsenedCount: number; improvedCount: number; addedCount: number; removedCount: number };
  worsened: ClauseDelta[];
  improved: ClauseDelta[];
  added: ClauseDelta[];
  removed: ClauseDelta[];
};

function SeverityPill({ value }: { value: ClauseDelta['from'] | ClauseDelta['to'] }) {
  if (!value) return <span className="text-subtle">none</span>;
  const cls = value === 'high'
    ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
    : value === 'medium'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
      : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${cls}`}>{value}</span>;
}

export default function ComparePage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [result, setResult] = useState<CompareResponse | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/history');
      if (!res.ok) {
        setError('Could not load history');
        setLoading(false);
        return;
      }
      const json = await res.json();
      const rows: HistoryItem[] = (json.analyses ?? []).filter((x: HistoryItem) => x.riskScore != null);
      setHistory(rows);
      setLeftId(rows[1]?.id ?? rows[0]?.id ?? '');
      setRightId(rows[0]?.id ?? '');
      setLoading(false);
    })();
  }, []);

  const leftItem = useMemo(() => history.find((h) => h.id === leftId) ?? null, [history, leftId]);
  const rightItem = useMemo(() => history.find((h) => h.id === rightId) ?? null, [history, rightId]);

  async function handleCompare() {
    if (!leftId || !rightId) {
      setError('Select both analyses');
      return;
    }
    if (leftId === rightId) {
      setError('Select two different analyses');
      return;
    }
    setCompareLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ leftId, rightId });
      const res = await fetch(`/api/compare?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message ?? 'Comparison failed');
        setCompareLoading(false);
        return;
      }
      setResult(json);
    } catch {
      setError('Comparison failed');
    }
    setCompareLoading(false);
  }

  const scoreDeltaLabel = result
    ? result.scoreDelta > 0
      ? `+${result.scoreDelta}`
      : `${result.scoreDelta}`
    : '0';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="surface-card p-6 md:p-8">
        <h1 className="text-3xl font-bold mb-2">Compare contracts</h1>
        <p className="text-subtle mb-6">
          Compare two completed analyses to see what risks were added, worsened, improved, or removed.
        </p>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="text-sm">
            <span className="block text-subtle mb-1">Baseline analysis (older)</span>
            <select value={leftId} onChange={(e) => setLeftId(e.target.value)} className="input-field">
              <option value="">Select baseline</option>
              {history.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.filename} • {new Date(h.createdAt).toLocaleDateString()} • {h.riskScore}/100
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="block text-subtle mb-1">Candidate analysis (newer)</span>
            <select value={rightId} onChange={(e) => setRightId(e.target.value)} className="input-field">
              <option value="">Select candidate</option>
              {history.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.filename} • {new Date(h.createdAt).toLocaleDateString()} • {h.riskScore}/100
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="button" onClick={handleCompare} disabled={compareLoading} className="btn-primary mt-4">
          {compareLoading ? 'Comparing…' : 'Compare analyses'}
        </button>
        {error && <p className="text-sm mt-3" style={{ color: 'var(--danger)' }}>{error}</p>}
      </section>

      {result && (
        <>
          <section className="surface-card p-6">
            <h2 className="text-lg font-semibold mb-3">Risk delta</h2>
            <div className="grid md:grid-cols-3 gap-3 text-sm">
              <div className="surface-card-soft p-3">
                <p className="text-subtle">Baseline</p>
                <p className="font-medium">{leftItem?.filename ?? result.baseline.filename}</p>
                <p>{result.baseline.riskScore ?? 0}/100</p>
              </div>
              <div className="surface-card-soft p-3">
                <p className="text-subtle">Candidate</p>
                <p className="font-medium">{rightItem?.filename ?? result.candidate.filename}</p>
                <p>{result.candidate.riskScore ?? 0}/100</p>
              </div>
              <div className="surface-card-soft p-3">
                <p className="text-subtle">Change</p>
                <p className={`font-medium ${result.scoreDelta > 0 ? 'text-red-600' : result.scoreDelta < 0 ? 'text-emerald-600' : ''}`}>
                  {scoreDeltaLabel}
                </p>
                <p className="text-subtle text-xs">positive means risk increased</p>
              </div>
            </div>
          </section>

          <section className="surface-card p-6">
            <h2 className="text-lg font-semibold mb-3">Clause changes</h2>
            <div className="grid md:grid-cols-4 gap-3 mb-4 text-sm">
              <div className="surface-card-soft p-3"><span className="font-medium">{result.summary.worsenedCount}</span> worsened</div>
              <div className="surface-card-soft p-3"><span className="font-medium">{result.summary.improvedCount}</span> improved</div>
              <div className="surface-card-soft p-3"><span className="font-medium">{result.summary.addedCount}</span> added</div>
              <div className="surface-card-soft p-3"><span className="font-medium">{result.summary.removedCount}</span> removed</div>
            </div>

            <div className="space-y-3">
              {[...result.worsened, ...result.added, ...result.improved, ...result.removed].slice(0, 20).map((delta) => (
                <div key={`${delta.clauseType}-${delta.direction}`} className="surface-card-soft p-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{delta.clauseType.replace(/_/g, ' ')}</span>
                    <span className="text-xs text-subtle uppercase">{delta.direction}</span>
                    <SeverityPill value={delta.from} />
                    <span className="text-xs text-subtle">→</span>
                    <SeverityPill value={delta.to} />
                  </div>
                  {delta.recommendation && <p className="text-sm text-subtle mt-1">{delta.recommendation}</p>}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
