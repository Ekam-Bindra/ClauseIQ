import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <span className="font-semibold text-lg">ClauseGuard</span>
          <nav className="flex items-center gap-4">
            <Link href="/login" className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100">
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-blue-600 text-white px-4 py-2 hover:bg-blue-700"
            >
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-20">
        <h1 className="text-4xl md:text-5xl font-bold text-center max-w-2xl mb-4">
          Contract risk, in plain English
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400 text-center max-w-xl mb-10">
          Upload a contract. Get a risk score, flagged clauses, and negotiation bullets. 
          Not legal advice — just clarity before you sign.
        </p>
        <Link
          href="/signup"
          className="rounded-lg bg-blue-600 text-white px-6 py-3 text-lg font-medium hover:bg-blue-700"
        >
          Get started free
        </Link>
        <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-500">
          1 free analysis per month · PDF & DOCX · No credit card
        </p>
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-6">
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center justify-center gap-6 text-sm text-zinc-500">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/disclaimer">Disclaimer</Link>
          <Link href="/contact">Contact</Link>
        </div>
      </footer>
    </div>
  );
}
