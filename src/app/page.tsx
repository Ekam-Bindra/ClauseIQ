import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="app-shell">
      <header className="border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="container-standard py-4 flex items-center justify-between">
          <span className="font-semibold text-lg tracking-tight">ClauseGuard</span>
          <nav className="flex items-center gap-4">
            <Link href="/login" className="text-subtle hover:opacity-90">
              Log in
            </Link>
            <Link href="/signup" className="btn-primary">
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 container-standard py-16 md:py-24">
        <section className="surface-card p-8 md:p-12 relative overflow-hidden">
          <div className="absolute -right-14 -top-14 h-44 w-44 rounded-full opacity-40" style={{ background: 'var(--accent-soft)' }} />
          <div className="pill mb-4">AI Contract Risk Checker</div>
          <h1 className="text-4xl md:text-6xl font-bold max-w-3xl mb-4">
            Spot contract risk before you sign.
          </h1>
          <p className="text-lg text-subtle max-w-2xl mb-8">
            Upload a lease, MSA, or services agreement and get a risk score, line-level red flags, and negotiation-ready recommendations.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/signup" className="btn-primary px-6 py-3 text-lg">
              Start free analysis
            </Link>
            <Link href="/login" className="btn-secondary px-6 py-3">
              I already have an account
            </Link>
          </div>
          <ul className="mt-8 grid md:grid-cols-3 gap-3 text-sm text-subtle">
            <li className="surface-card-soft px-3 py-2">Line-level risky clause highlights</li>
            <li className="surface-card-soft px-3 py-2">Negotiation bullets in plain English</li>
            <li className="surface-card-soft px-3 py-2">Private, authenticated analysis history</li>
          </ul>
        </section>
      </main>

      <footer className="border-t py-6" style={{ borderColor: 'var(--border)' }}>
        <div className="container-standard flex flex-wrap items-center justify-center gap-6 text-sm text-subtle">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/disclaimer">Disclaimer</Link>
          <Link href="/contact">Contact</Link>
        </div>
      </footer>
    </div>
  );
}
