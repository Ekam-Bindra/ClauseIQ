'use client';

import { useState, useEffect } from 'react';

export default function BillingPage() {
  const [loading, setLoading] = useState(true);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/stripe/portal');
        if (!res.ok) {
          setError('Could not load billing');
          setLoading(false);
          return;
        }
        const data = await res.json();
        setPortalUrl(data.url ?? null);
      } catch {
        setError('Something went wrong');
      }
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
      <h1 className="text-2xl font-bold mb-2">Billing</h1>
      <p className="text-zinc-600 dark:text-zinc-400 mb-6">
        Manage your subscription and payment method.
      </p>
      {error && <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>}
      {portalUrl ? (
        <a
          href={portalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block rounded-lg bg-blue-600 text-white px-4 py-2 font-medium hover:bg-blue-700"
        >
          Open billing portal
        </a>
      ) : (
        <p className="text-zinc-500">Billing portal is not configured. Add Stripe keys to enable.</p>
      )}
      <div className="mt-6 p-4 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
        <strong>Free tier:</strong> 1 upload/month, max 10 pages, 5 MB per file.<br />
        <strong>Paid:</strong> Higher limits and PDF export. Upgrade from the portal.
      </div>
    </div>
  );
}
