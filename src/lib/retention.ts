import { db, documents, subscriptions, users } from '@/lib/db';
import { and, eq, isNull, lte, or } from 'drizzle-orm';
import { deleteObject } from '@/lib/s3';
import { FREE_RETENTION_DAYS, PAID_RETENTION_DAYS } from '@/lib/limits';
import { logError, logInfo } from '@/lib/logger';
import { isAdminEmail } from '@/lib/admin';

export async function runRetentionCleanup(dryRun = false): Promise<{ deleted: number; failed: number }> {
  const now = Date.now();
  const freeCutoff = new Date(now - FREE_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const paidCutoff = new Date(now - PAID_RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const freeRows = await db
    .select({ id: documents.id, storageKey: documents.storageKey, email: users.email })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.userId))
    .leftJoin(subscriptions, eq(subscriptions.userId, documents.userId))
    .where(
      and(
        lte(documents.createdAt, freeCutoff),
        or(
          isNull(subscriptions.id),
          eq(subscriptions.plan, 'free'),
          eq(subscriptions.status, 'cancelled'),
        ),
      ),
    );

  const paidRows = await db
    .select({ id: documents.id, storageKey: documents.storageKey, email: users.email })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.userId))
    .innerJoin(subscriptions, eq(subscriptions.userId, documents.userId))
    .where(
      and(
        eq(subscriptions.plan, 'pro'),
        eq(subscriptions.status, 'active'),
        lte(documents.createdAt, paidCutoff),
      ),
    );

  const targets = [...freeRows, ...paidRows];
  let deleted = 0;
  let failed = 0;

  for (const row of targets) {
    if (isAdminEmail(row.email)) {
      continue;
    }
    try {
      if (!dryRun) {
        await deleteObject(row.storageKey);
        await db.delete(documents).where(eq(documents.id, row.id));
      }
      deleted++;
    } catch (e) {
      failed++;
      logError('Retention cleanup failed for document', { documentId: row.id, error: String(e) });
    }
  }

  logInfo('Retention cleanup completed', { dryRun, deleted, failed });
  return { deleted, failed };
}
