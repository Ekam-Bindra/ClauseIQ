'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

export default function BillingPage() {
  const [loading, setLoading] = useState(true);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [plan, setPlan] = useState<string>('free');
  const [error, setError] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [billingConfigured, setBillingConfigured] = useState(true);
  const searchParams = useSearchParams();

  useEffect(() => {
    (async () => {
      try {
        const [portalRes, meRes] = await Promise.all([
          fetch('/api/stripe/portal', { method: 'POST' }),
          fetch('/api/me'),
        ]);
        if (meRes.ok) {
          const me = await meRes.json();
          setPlan(me.plan ?? 'free');
        }
        if (!portalRes.ok) {
          if (portalRes.status === 503) {
            setBillingConfigured(false);
          } else {
            setError('Could not load billing');
          }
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
    setError(null);
    try {
      const res = await fetch('/api/stripe/checkout', { method: 'POST' });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else {
        if (res.status === 503) setBillingConfigured(false);
        setError(data.message ?? 'Could not start checkout');
      }
    } catch {
      setError('Something went wrong');
    }
    setCheckoutLoading(false);
  }

  async function handlePaymentMethodUpdate() {
    setPortalLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/portal?flow=payment_method_update', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (data.url) {
        window.location.href = data.url;
      } else {
        if (res.status === 503) setBillingConfigured(false);
        setError(data.message ?? 'Could not open payment method settings');
      }
    } catch {
      setError('Something went wrong');
    }
    setPortalLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="h-8 w-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="surface-card p-6 md:p-8">
      <h1 className="text-3xl font-bold mb-2">Billing</h1>
      <p className="text-subtle mb-6">
        Manage your subscription and payment method.
      </p>
      {success === '1' && <p className="mb-4 text-sm pill">Thanks for upgrading! Your plan is now active.</p>}
      {canceled === '1' && <p className="mb-4 text-subtle">Checkout was canceled.</p>}
      {error && <p className="mb-4" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        {plan !== 'pro' && billingConfigured && (
          <button
            type="button"
            onClick={handleUpgrade}
            disabled={checkoutLoading}
            className="btn-primary"
          >
            {checkoutLoading ? 'Redirecting…' : 'Upgrade to Pro'}
          </button>
        )}
        {portalUrl && (
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            {plan === 'pro' ? 'Manage subscription' : 'Billing portal'}
          </a>
        )}
        {billingConfigured && (
          <button
            type="button"
            onClick={handlePaymentMethodUpdate}
            disabled={portalLoading}
            className="btn-secondary"
          >
            {portalLoading ? 'Opening…' : 'Update payment method'}
          </button>
        )}
      </div>
      {!billingConfigured && (
        <p className="text-subtle text-sm mb-4">Add Stripe keys and product price ID to enable billing.</p>
      )}
      <div className="surface-card-soft p-4 text-sm text-subtle">
        <strong>Free tier:</strong> 1 upload/month, max 10 pages, 5 MB per file.<br />
        <strong>Pro:</strong> More uploads, max 50 pages, 10 MB per file, PDF export.
      </div>
    </div>
  );
}
