'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';

type Finding = {
  id: string;
  clauseType: string;
  severity: 'high' | 'medium' | 'low';
  snippet: string;
  page: number | null;
  lineStart?: number | null;
  lineEnd?: number | null;
  recommendation: string | null;
  redlineDraft?: string;
};

type AnalysisResult = {
  status: string;
  riskScore: number | null;
  riskLabel: string | null;
  summary: string | null;
  findings: Finding[];
  negotiationBullets: string[];
  filename?: string;
  playbook?: {
    selected: {
      id: string;
      name: string;
      audience: string;
      summary: string;
      negotiationFocus: string[];
      defaultThresholdHigh: number;
      defaultThresholdMedium: number;
    };
    available: Array<{ id: string; name: string; audience: string }>;
  };
  thresholds?: { high: number; medium: number };
  riskBand?: 'high' | 'medium' | 'low' | null;
  dealBreakerAlerts?: Array<{
    clauseType: string;
    severity: 'high' | 'medium' | 'low';
    message: string;
    recommendation: string | null;
  }>;
  prioritizedActions?: string[];
  redlineBlocks?: Array<{
    clauseType: string;
    text: string;
  }>;
};

export default function ResultsPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [copyDone, setCopyDone] = useState(false);
  const [copiedRedline, setCopiedRedline] = useState<string | null>(null);
  const [playbook, setPlaybook] = useState(searchParams.get('playbook') ?? 'startup');
  const [thresholdHigh, setThresholdHigh] = useState(searchParams.get('thresholdHigh') ?? '70');
  const [thresholdMedium, setThresholdMedium] = useState(searchParams.get('thresholdMedium') ?? '40');

  useEffect(() => {
    if (!id) return;
    (async () => {
      const qs = new URLSearchParams({
        playbook,
        thresholdHigh,
        thresholdMedium,
      });
      const res = await fetch(`/api/analysis/${id}?${qs.toString()}`);
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const json = await res.json();
      setData(json);
      setLoading(false);
    })();
  }, [id, playbook, thresholdHigh, thresholdMedium]);

  const copyBullets = () => {
    if (!data?.negotiationBullets?.length) return;
    navigator.clipboard.writeText(data.negotiationBullets.join('\n'));
    setCopyDone(true);
    setTimeout(() => setCopyDone(false), 2000);
  };

  const copyRedline = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedRedline(key);
    setTimeout(() => setCopiedRedline(null), 1500);
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (data.status !== 'completed') {
    return (
      <div>
        <p className="text-zinc-600">Analysis status: {data.status}</p>
        <Link href="/dashboard" className="text-blue-600 hover:underline">Back to upload</Link>
      </div>
    );
  }

  const topFindings = (data.findings ?? []).slice(0, 5);
  const severityColor = (s: string) =>
    s === 'high' ? 'text-red-600 dark:text-red-400' : s === 'medium' ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-600';

  const bandPill = data.riskBand === 'high'
    ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
    : data.riskBand === 'medium'
      ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Analysis results</h1>
        <Link href="/dashboard/history" className="text-sm text-subtle hover:underline">
          View history
        </Link>
      </div>

      {/* Playbook controls */}
      <section className="surface-card p-6">
        <h2 className="text-lg font-semibold mb-2">Negotiation playbook</h2>
        <p className="text-subtle text-sm mb-4">
          Tailor priorities and deal-breaker thresholds for your role.
        </p>
        <div className="grid md:grid-cols-3 gap-3">
          <label className="text-sm">
            <span className="block text-subtle mb-1">Playbook</span>
            <select
              value={playbook}
              onChange={(e) => setPlaybook(e.target.value)}
              className="input-field"
            >
              {(data.playbook?.available ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="block text-subtle mb-1">High risk threshold</span>
            <input
              type="number"
              className="input-field"
              min={40}
              max={95}
              value={thresholdHigh}
              onChange={(e) => setThresholdHigh(e.target.value)}
            />
          </label>
          <label className="text-sm">
            <span className="block text-subtle mb-1">Medium risk threshold</span>
            <input
              type="number"
              className="input-field"
              min={20}
              max={80}
              value={thresholdMedium}
              onChange={(e) => setThresholdMedium(e.target.value)}
            />
          </label>
        </div>
        {data.playbook?.selected && (
          <div className="surface-card-soft p-4 mt-4">
            <p className="font-medium">{data.playbook.selected.name}</p>
            <p className="text-sm text-subtle mt-1">{data.playbook.selected.summary}</p>
            <ul className="list-disc list-inside text-sm text-subtle mt-2">
              {data.playbook.selected.negotiationFocus.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Risk score */}
      <section className="surface-card p-6">
        <h2 className="text-lg font-semibold mb-2">Risk score</h2>
        <div className="flex items-center gap-4">
          <div className="text-3xl font-bold">{data.riskScore ?? 0}/100</div>
          {data.riskLabel && (
            <span className={`px-2 py-1 rounded text-sm font-medium ${
              data.riskLabel === 'High' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
              data.riskLabel === 'Medium' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' :
              'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
            }`}>
              {data.riskLabel}
            </span>
          )}
          {data.riskBand && (
            <span className={`px-2 py-1 rounded text-sm font-medium ${bandPill}`}>
              Playbook band: {data.riskBand.toUpperCase()}
            </span>
          )}
        </div>
        {data.thresholds && (
          <p className="text-xs text-subtle mt-2">
            Thresholds: high ≥ {data.thresholds.high}, medium ≥ {data.thresholds.medium}
          </p>
        )}
      </section>

      {/* Deal-breaker alerts */}
      {!!data.dealBreakerAlerts?.length && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">Deal-breaker alerts</h2>
          <div className="space-y-3">
            {data.dealBreakerAlerts.map((alert, idx) => (
              <div key={`${alert.clauseType}-${idx}`} className="rounded-xl border p-3" style={{ borderColor: 'var(--danger)' }}>
                <p className="font-medium">{alert.clauseType.replace(/_/g, ' ')}</p>
                <p className="text-sm text-subtle">{alert.message}</p>
                {alert.recommendation && <p className="text-sm mt-1">{alert.recommendation}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Prioritized actions */}
      {!!data.prioritizedActions?.length && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">Prioritized next actions</h2>
          <ul className="list-disc list-inside text-sm text-subtle space-y-1">
            {data.prioritizedActions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Redline-ready clauses */}
      {!!data.redlineBlocks?.length && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">Redline-ready clauses</h2>
          <p className="text-sm text-subtle mb-3">
            Draft language starters to speed up negotiation review.
          </p>
          <div className="space-y-3">
            {data.redlineBlocks.map((block, idx) => {
              const key = `${block.clauseType}-${idx}`;
              return (
                <div key={key} className="surface-card-soft p-3">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <p className="font-medium">{block.clauseType.replace(/_/g, ' ')}</p>
                    <button
                      type="button"
                      onClick={() => copyRedline(key, block.text)}
                      className="btn-secondary text-xs"
                    >
                      {copiedRedline === key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-sm text-subtle whitespace-pre-wrap">{block.text}</p>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-subtle mt-3">Review with counsel before use.</p>
        </section>
      )}

      {/* Summary */}
      {data.summary && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">Summary</h2>
          <p className="text-subtle whitespace-pre-wrap">{data.summary}</p>
        </section>
      )}

      {/* Top red flags */}
      {topFindings.length > 0 && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">Key red flags</h2>
          <ul className="space-y-3">
            {topFindings.map((f) => (
              <li key={f.id} className="surface-card-soft p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium">{f.clauseType.replace(/_/g, ' ')}</span>
                  <span className={`text-sm ${severityColor(f.severity)}`}>{f.severity}</span>
                  {f.page != null && <span className="text-xs text-zinc-500">p.{f.page}</span>}
                  {f.lineStart != null && (
                    <span className="text-xs text-zinc-500">
                      {f.lineEnd != null && f.lineEnd !== f.lineStart
                        ? `L${f.lineStart}-L${f.lineEnd}`
                        : `L${f.lineStart}`}
                    </span>
                  )}
                </div>
                <p className="text-sm text-subtle italic">&ldquo;{f.snippet}&rdquo;</p>
                {f.recommendation && (
                  <p className="text-sm mt-1">{f.recommendation}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Full clause table */}
      {data.findings?.length > 0 && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">All clauses</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                  <th className="text-left py-2">Type</th>
                  <th className="text-left py-2">Severity</th>
                  <th className="text-left py-2">Lines</th>
                  <th className="text-left py-2">Evidence</th>
                  <th className="text-left py-2">Recommendation</th>
                </tr>
              </thead>
              <tbody>
                {data.findings.map((f) => (
                  <tr key={f.id} className="border-b" style={{ borderColor: 'var(--border)' }}>
                    <td className="py-2 font-medium">{f.clauseType.replace(/_/g, ' ')}</td>
                    <td className={`py-2 ${severityColor(f.severity)}`}>{f.severity}</td>
                    <td className="py-2 text-subtle">
                      {f.lineStart != null
                        ? (f.lineEnd != null && f.lineEnd !== f.lineStart ? `L${f.lineStart}-L${f.lineEnd}` : `L${f.lineStart}`)
                        : '—'}
                    </td>
                    <td className="py-2 max-w-xs truncate" title={f.snippet}>{f.snippet}</td>
                    <td className="py-2 max-w-xs">{f.recommendation ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Negotiation bullets */}
      {data.negotiationBullets?.length > 0 && (
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold mb-2">Negotiation email bullets</h2>
          <ul className="list-disc list-inside text-subtle space-y-1 mb-2">
            {data.negotiationBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={copyBullets}
            className="btn-secondary text-sm"
          >
            {copyDone ? 'Copied!' : 'Copy to clipboard'}
          </button>
        </section>
      )}

      {/* Export PDF */}
      <section className="surface-card p-6">
        <a
          href={`/api/export/${id}`}
          download
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary inline-block"
        >
          Download PDF report
        </a>
        <p className="mt-2 text-xs text-subtle">
          Paid plans only. <Link href="/dashboard/billing" className="hover:underline" style={{ color: 'var(--accent)' }}>Upgrade</Link> if the link does not work.
        </p>
      </section>

      <Link href="/dashboard" className="inline-block hover:underline" style={{ color: 'var(--accent)' }}>
        Analyze another contract
      </Link>
    </div>
  );
}
