import Link from 'next/link';

export default function TermsPage() {
  return (
    <div className="min-h-screen max-w-2xl mx-auto px-4 py-12">
      <Link href="/" className="text-blue-600 hover:underline text-sm">← ClauseGuard</Link>
      <h1 className="text-2xl font-bold mt-4">Terms of Service</h1>
      <p className="text-zinc-500 text-sm mt-1">Last updated: {new Date().toISOString().slice(0, 10)}</p>
      <div className="prose dark:prose-invert mt-6 text-zinc-600 dark:text-zinc-400 space-y-4">
        <p>By using ClauseGuard you agree to these terms. We provide a contract analysis tool for informational purposes only.</p>
        <p>You must not use the service for illegal purposes or to process documents you do not have the right to use. We may suspend or terminate access for abuse.</p>
        <p>Our service is provided &quot;as is&quot;. We do not guarantee accuracy of analysis. See our Disclaimer page.</p>
        <p>We may update these terms; continued use after changes constitutes acceptance.</p>
      </div>
      <Link href="/" className="inline-block mt-8 text-blue-600 hover:underline">Back to home</Link>
    </div>
  );
}
