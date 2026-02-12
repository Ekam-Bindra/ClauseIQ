import { describe, it, expect, vi, beforeEach } from 'vitest';

const deleteWhereMock = vi.fn();
const deleteMock = vi.fn(() => ({ where: deleteWhereMock }));
const selectMock = vi.fn();
const logErrorMock = vi.fn();
const logInfoMock = vi.fn();
const deleteObjectMock = vi.fn();

function makeSelectBuilder(rows: Array<{ id: string; storageKey: string; email: string }>) {
  const joined = {
    leftJoin: () => joined,
    innerJoin: () => joined,
    where: async () => rows,
  };
  return {
    from: () => joined,
  };
}

vi.mock('@/lib/db', () => ({
  db: {
    select: selectMock,
    delete: deleteMock,
  },
  documents: { id: 'id', storageKey: 'storageKey', userId: 'userId', createdAt: 'createdAt' },
  subscriptions: { id: 'id', userId: 'userId', plan: 'plan', status: 'status' },
  users: { id: 'id', email: 'email' },
}));

vi.mock('@/lib/s3', () => ({
  deleteObject: deleteObjectMock,
}));

vi.mock('@/lib/logger', () => ({
  logError: logErrorMock,
  logInfo: logInfoMock,
}));

describe('retention cleanup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not delete data in dry-run mode', async () => {
    selectMock
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'free-1', storageKey: 'k1', email: 'free@example.com' }]))
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'pro-1', storageKey: 'k2', email: 'pro@example.com' }]));

    const { runRetentionCleanup } = await import('@/lib/retention');
    const result = await runRetentionCleanup(true);

    expect(result).toEqual({ deleted: 2, failed: 0 });
    expect(deleteObjectMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('counts failures when object deletion fails', async () => {
    selectMock
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'free-1', storageKey: 'k1', email: 'free@example.com' }]))
      .mockReturnValueOnce(makeSelectBuilder([]));
    deleteObjectMock.mockRejectedValueOnce(new Error('boom'));

    const { runRetentionCleanup } = await import('@/lib/retention');
    const result = await runRetentionCleanup(false);

    expect(result).toEqual({ deleted: 0, failed: 1 });
    expect(logErrorMock).toHaveBeenCalled();
  });
});
