export const FREE_UPLOADS_PER_MONTH = parseInt(process.env.FREE_TIER_UPLOADS_PER_MONTH ?? '1', 10);
export const FREE_MAX_PAGES = parseInt(process.env.FREE_TIER_MAX_PAGES ?? '10', 10);
export const FREE_MAX_FILE_MB = parseInt(process.env.FREE_TIER_MAX_FILE_MB ?? '5', 10);
export const PAID_MAX_PAGES = parseInt(process.env.PAID_TIER_MAX_PAGES ?? '50', 10);
export const PAID_MAX_FILE_MB = parseInt(process.env.PAID_TIER_MAX_FILE_MB ?? '10', 10);

export function getMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
