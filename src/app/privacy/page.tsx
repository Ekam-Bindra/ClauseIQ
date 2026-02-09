import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen max-w-2xl mx-auto px-4 py-12">
      <Link href="/" className="text-blue-600 hover:underline text-sm">← ClauseGuard</Link>
      <h1 className="text-2xl font-bold mt-4">Privacy Policy</h1>
      <p className="text-zinc-500 text-sm mt-1">Last updated: {new Date().toISOString().slice(0, 10)}</p>
      <div className="prose dark:prose-invert mt-6 text-zinc-600 dark:text-zinc-400 space-y-4">
        <p>We collect the information you provide (email, name, uploaded documents) to provide the service. We use it only to run analysis and maintain your account.</p>
        <p>Uploaded files are stored temporarily and may be deleted after a retention period (e.g. 30 days for free tier, 90 days for paid). We do not sell your data.</p>
        <p>We use industry-standard measures to protect data in transit and at rest. You can request deletion of your data by contacting us.</p>
      </div>
      <Link href="/" className="inline-block mt-8 text-blue-600 hover:underline">Back to home</Link>
    </div>
  );
}
