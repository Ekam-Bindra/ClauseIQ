import { UploadForm } from '@/components/UploadForm';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <section className="surface-card p-6 md:p-8">
        <div className="pill mb-3">Flow: Upload → Analyze → Review</div>
        <h1 className="text-3xl font-bold mb-2">Analyze a contract</h1>
        <p className="text-subtle mb-6">
          Upload a PDF or DOCX. ClauseGuard extracts terms, scores risk, and returns line-level flags with negotiation suggestions.
        </p>
        <UploadForm />
      </section>
      <p className="text-sm text-subtle">
        Not legal advice. We don’t store your contracts longer than needed. See our{' '}
        <a href="/privacy" className="underline">Privacy Policy</a> and{' '}
        <a href="/disclaimer" className="underline">Disclaimer</a>.
      </p>
    </div>
  );
}
