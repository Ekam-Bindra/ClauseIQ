import { UploadForm } from '@/components/UploadForm';

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Analyze a contract</h1>
      <p className="text-zinc-600 dark:text-zinc-400 mb-6">
        Upload a PDF or DOCX file. We’ll extract text and flag risky clauses with a risk score and negotiation suggestions.
      </p>
      <UploadForm />
      <p className="mt-4 text-sm text-zinc-500">
        Not legal advice. We don’t store your contracts longer than needed. See our{' '}
        <a href="/privacy" className="underline">Privacy Policy</a> and{' '}
        <a href="/disclaimer" className="underline">Disclaimer</a>.
      </p>
    </div>
  );
}
