'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

export default function BillingPage() {
  const [loading, setLoading] = useState(true);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [plan, setPlan] = useState<string>('free');
  const [error, setError] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    (async () => {
      try {
        const [portalRes, meRes] = await Promise.all([
          fetch('/api/stripe/portal'),
          fetch('/api/me'),
        ]);
        if (meRes.ok) {
          const me = await meRes.json();
          setPlan(me.plan ?? 'free');
        }
        if (!portalRes.ok) {
          setError('Could not load billing');
          setLoading(false);
          return;
        }
        const data = await portalRes.json();
        setPortalUrl(data.url ?? null);
      } catch {
        setError('Something went wrong');
      }
      setLoading(false);
    })();
  }, []);

  const success = searchParams.get('success');
  const canceled = searchParams.get('canceled');

  async function handleUpgrade() {
    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/stripe/checkout', { method: 'POST' });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else setError(data.message ?? 'Could not start checkout');
    } catch {
      setError('Something went wrong');
    }
    setCheckoutLoading(false);
  }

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
      {success === '1' && <p className="mb-4 text-green-600 dark:text-green-400">Thanks for upgrading! Your plan is now active.</p>}
      {canceled === '1' && <p className="mb-4 text-zinc-500">Checkout was canceled.</p>}
      {error && <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        {plan !== 'pro' && (
          <button
            type="button"
            onClick={handleUpgrade}
            disabled={checkoutLoading}
            className="rounded-lg bg-blue-600 text-white px-4 py-2 font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {checkoutLoading ? 'Redirecting…' : 'Upgrade to Pro'}
          </button>
        )}
        {portalUrl && (
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            {plan === 'pro' ? 'Manage subscription' : 'Billing portal'}
          </a>
        )}
      </div>
      {!portalUrl && !process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY && (
        <p className="text-zinc-500 text-sm mb-4">Add Stripe keys to enable billing.</p>
      )}
      <div className="p-4 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm text-zinc-600 dark:text-zinc-400">
        <strong>Free tier:</strong> 1 upload/month, max 10 pages, 5 MB per file.<br />
        <strong>Pro:</strong> More uploads, max 50 pages, 10 MB per file, PDF export.
      </div>
    </div>
  );
}
