export const FREE_UPLOADS_PER_MONTH = parseInt(process.env.FREE_TIER_UPLOADS_PER_MONTH ?? '1', 10);
export const FREE_MAX_PAGES = parseInt(process.env.FREE_TIER_MAX_PAGES ?? '10', 10);
export const FREE_MAX_FILE_MB = parseInt(process.env.FREE_TIER_MAX_FILE_MB ?? '5', 10);
export const PAID_UPLOADS_PER_MONTH = parseInt(process.env.PAID_TIER_UPLOADS_PER_MONTH ?? '10', 10);
export const PAID_MAX_PAGES = parseInt(process.env.PAID_TIER_MAX_PAGES ?? '50', 10);
export const PAID_MAX_FILE_MB = parseInt(process.env.PAID_TIER_MAX_FILE_MB ?? '10', 10);
export const FREE_RETENTION_DAYS = parseInt(process.env.FREE_RETENTION_DAYS ?? '30', 10);
export const PAID_RETENTION_DAYS = parseInt(process.env.PAID_RETENTION_DAYS ?? '90', 10);

export type PlanName = 'free' | 'pro';

export type PlanLimits = {
  uploadsPerMonth: number;
  maxPages: number;
  maxFileMb: number;
  retentionDays: number;
};

const PAID_ACTIVE_STATUSES = new Set(['active', 'trialing', 'past_due']);

export function normalizePlan(rawPlan?: string | null, rawStatus?: string | null): PlanName {
  const plan = (rawPlan ?? 'free').toLowerCase();
  const status = (rawStatus ?? 'free').toLowerCase();
  if (plan === 'pro' && PAID_ACTIVE_STATUSES.has(status)) return 'pro';
  return 'free';
}

export function getPlanLimits(plan: PlanName): PlanLimits {
  if (plan === 'pro') {
    return {
      uploadsPerMonth: PAID_UPLOADS_PER_MONTH,
      maxPages: PAID_MAX_PAGES,
      maxFileMb: PAID_MAX_FILE_MB,
      retentionDays: PAID_RETENTION_DAYS,
    };
  }
  return {
    uploadsPerMonth: FREE_UPLOADS_PER_MONTH,
    maxPages: FREE_MAX_PAGES,
    maxFileMb: FREE_MAX_FILE_MB,
    retentionDays: FREE_RETENTION_DAYS,
  };
}

export function getUnlimitedPlanLimits(): PlanLimits {
  return {
    uploadsPerMonth: 1_000_000,
    maxPages: 1_000_000,
    maxFileMb: 1_000,
    retentionDays: 36500,
  };
}

export function getMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
