import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * AC16 (QA, T7): a balance below zero survives the phone's cache, so the app
 * still knows it offline. PointsProvider runs for real against a migrated
 * in-memory SQLite database (the same SQL the phone runs); only the database
 * handle is swapped in.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: vi.fn(async () => database),
  queueWrite: vi.fn(async (work: (handle: unknown) => Promise<unknown>) => work(database)),
}));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { callComponent } = await import('@/testing/elementTree');
const { openMigratedMemoryDatabase } = await import('@/db/testing/memoryDatabase');
const { getSettings, saveBalanceCache, saveSendableCache } = await import('@/db/repositories/account');
const { PointsProvider } = await import('../PointsProvider');

type Held = { balanceUnits: number | null; sendableUnits: number | null; balanceCheckedAt: number | null; applyServerBalance: (balance: number, sendable?: number) => void };

/** The provider called as a function: its element's `value` is what `usePoints()` hands every screen. */
function mountProvider() {
  const hook = renderHook(() => callComponent(PointsProvider, { children: null }) as { props: { value: Held } });
  return { held: () => hook.result.props.value, hook };
}

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
});
afterEach(() => cleanupHooks());

describe('the phone cache below zero', () => {
  it('stores a balance below zero as it is, quarter points included', async () => {
    await saveBalanceCache(database, -161, 7_000);
    await saveSendableCache(database, 0);
    expect(await getSettings(database)).toMatchObject({ balanceUnitsCache: -161, sendableUnitsCache: 0, balanceCheckedAt: 7_000 });
  });

  it('opens offline at the cached −120 with nothing sendable, even when the cached sendable amount is older and larger', async () => {
    await saveSendableCache(database, 240);
    await saveBalanceCache(database, -120, 7_000);
    const { held } = mountProvider();
    await settle();
    expect(held()).toMatchObject({ balanceUnits: -120, sendableUnits: 0, balanceCheckedAt: 7_000 });
  });
});

describe('server answers below zero', () => {
  it('caps the sendable amount at 0 and caches both, so the next offline start shows the same', async () => {
    const { held } = mountProvider();
    await settle();
    held().applyServerBalance(-120, 0);
    await settle();
    expect(held()).toMatchObject({ balanceUnits: -120, sendableUnits: 0 });
    expect(await getSettings(database)).toMatchObject({ balanceUnitsCache: -120, sendableUnitsCache: 0 });

    const reopened = mountProvider();
    await settle();
    expect(reopened.held()).toMatchObject({ balanceUnits: -120, sendableUnits: 0 });
  });

  it('a charge answer with no sendable amount below zero leaves nothing sendable (the old amount is capped)', async () => {
    const { held } = mountProvider();
    await settle();
    held().applyServerBalance(240, 240);
    held().applyServerBalance(-120);
    await settle();
    expect(held()).toMatchObject({ balanceUnits: -120, sendableUnits: 0 });
  });

  it('a purchase that covers it (R6) brings the balance and the sendable amount back: 80 / 80', async () => {
    const { held } = mountProvider();
    await settle();
    held().applyServerBalance(-120, 0);
    held().applyServerBalance(80, 80);
    await settle();
    expect(held()).toMatchObject({ balanceUnits: 80, sendableUnits: 80 });
    expect(await getSettings(database)).toMatchObject({ balanceUnitsCache: 80, sendableUnitsCache: 80 });
  });
});
