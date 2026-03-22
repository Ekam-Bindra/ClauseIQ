import { DashboardUploadHero } from '@/components/DashboardUploadHero';
import { UploadForm } from '@/components/UploadForm';

const steps = [
  {
    step: '01',
    title: 'Upload',
    description: 'Drop your lease, MSA, or services agreement and start a new contract review.',
  },
  {
    step: '02',
    title: 'Analyze',
    description: 'ClauseGuard scores clause risk against your playbook and highlights deal-breakers.',
  },
  {
    step: '03',
    title: 'Review',
    description: 'Inspect line-level evidence, recommendations, and export-ready analysis summaries.',
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        <DashboardUploadHero />
        <div className="surface-elevated p-5 md:p-6 lg:p-7">
          <UploadForm />
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {steps.map((step) => (
          <div key={step.step} className="process-tile">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-semibold"
                style={{
                  background: 'color-mix(in oklab, var(--accent-soft) 72%, var(--surface) 28%)',
                  color: 'var(--accent-strong)',
                }}
              >
                {step.step}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle">Workflow</p>
                <h2 className="text-xl font-semibold">{step.title}</h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-6 text-subtle md:text-[0.96rem]">{step.description}</p>
          </div>
        ))}
      </section>
      <p className="max-w-3xl text-sm leading-6 text-subtle">
        Not legal advice. We don’t store your contracts longer than needed. See our{' '}
        <a href="/privacy" className="font-medium underline underline-offset-4" style={{ textDecorationColor: 'var(--accent)' }}>Privacy Policy</a> and{' '}
        <a href="/disclaimer" className="font-medium underline underline-offset-4" style={{ textDecorationColor: 'var(--accent)' }}>Disclaimer</a>.
      </p>
    </div>
  );
}
