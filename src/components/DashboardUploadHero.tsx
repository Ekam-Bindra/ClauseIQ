type Benefit = {
  title: string;
  description: string;
};

type Stat = {
  label: string;
  value: string;
};

const benefits: Benefit[] = [
  {
    title: 'Risk scoring in minutes',
    description: 'Get fast first-pass risk analysis without reading the entire contract line by line.',
  },
  {
    title: 'Line-level clause evidence',
    description: 'Jump directly to flagged clauses with context tied to the exact contract language.',
  },
  {
    title: 'Negotiation-ready recommendations',
    description: 'See clear guidance you can use to revise terms before signing.',
  },
];

const stats: Stat[] = [
  { label: 'Formats', value: 'PDF + DOCX' },
  { label: 'Scoring', value: 'Playbook-based' },
  { label: 'History', value: 'Saved analyses' },
];

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
      <path
        d="M5 12.5 9.2 16.7 19 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DashboardUploadHero() {
  return (
    <section className="surface-hero-panel p-6 md:p-8 lg:p-10">
      <div className="pill mb-4">Contract review, simplified</div>
      <h1 className="max-w-xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.6rem] lg:leading-[1.02]">
        Review a contract before you sign
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-7 text-subtle md:text-lg">
        Upload a PDF or DOCX. ClauseGuard extracts risky clauses, scores exposure, and gives negotiation-ready guidance with line-level evidence.
      </p>

      <div className="mt-8 grid gap-3">
        {benefits.map((benefit) => (
          <div
            key={benefit.title}
            className="rounded-2xl border px-4 py-4 md:px-5"
            style={{
              borderColor: 'color-mix(in oklab, var(--border) 72%, var(--accent) 28%)',
              background: 'color-mix(in oklab, var(--surface) 68%, var(--accent-soft) 32%)',
            }}
          >
            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl"
                style={{
                  background: 'color-mix(in oklab, var(--accent-soft) 68%, var(--surface) 32%)',
                  color: 'var(--accent-strong)',
                }}
              >
                <CheckIcon />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold uppercase tracking-[0.16em]" style={{ color: 'var(--accent-strong)' }}>
                  Capability
                </p>
                <h2 className="text-lg font-semibold">{benefit.title}</h2>
                <p className="text-sm leading-6 text-subtle md:text-[0.96rem]">{benefit.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border px-4 py-4"
            style={{
              borderColor: 'color-mix(in oklab, var(--border) 82%, transparent)',
              background: 'color-mix(in oklab, var(--surface) 78%, var(--surface-soft) 22%)',
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle">{stat.label}</p>
            <p className="mt-2 text-base font-semibold md:text-lg">{stat.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
