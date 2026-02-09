import Link from 'next/link';

export default function ContactPage() {
  return (
    <div className="min-h-screen max-w-2xl mx-auto px-4 py-12">
      <Link href="/" className="text-blue-600 hover:underline text-sm">← ClauseGuard</Link>
      <h1 className="text-2xl font-bold mt-4">Contact</h1>
      <p className="text-zinc-600 dark:text-zinc-400 mt-2">
        For support or privacy requests, email us at{' '}
        <a href="mailto:support@clauseguard.com" className="text-blue-600 hover:underline">support@clauseguard.com</a>.
      </p>
      <Link href="/" className="inline-block mt-8 text-blue-600 hover:underline">Back to home</Link>
    </div>
  );
}
