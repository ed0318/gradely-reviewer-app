import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * Where the tour starts from the phone's own data: the launch blank check (T-D3b, TA2: no topics means blank,
 * a restore that brought topics is not) and Settings → Take the tour (TA6, T-D5: first step not earned, back
 * to Home, `auto` left off, step 1 when the phone cannot be read).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

let database: TestDatabase;
let isDatabaseBroken = false;
vi.mock('@/db/client', () => ({
  openDatabase: async () => {
    if (isDatabaseBroken) throw new Error('database');
    return database;
  },
}));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { resetFakeFileSystem } = await import('../../backup/__tests__/fakeFileSystem');
const { isBlankPhone } = await import('../isBlankPhone');
const { useTakeTheTour } = await import('../hooks/useTakeTheTour');
const store = await import('../store');
const { insertTopic } = await import('@/db/repositories/topics');
const { insertQuestion } = await import('@/db/repositories/questions');
const { insertExamWithFirstAttempt } = await import('@/db/repositories/exams');
const { buildAttempt, buildExam, buildMultipleQuestion, buildTopic } = await import('@/db/testing/fixtures');

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  isDatabaseBroken = false;
  resetFakeFileSystem();
  await store.forgetTourOnPhone();
  database = await openMigratedMemoryDatabase();
});
afterEach(() => cleanupHooks());

describe('the launch blank check', () => {
  it('is blank with no topics, and not blank once a topic exists (a restore, or a phone in use)', async () => {
    expect(await isBlankPhone()).toBe(true);
    await insertTopic(database, buildTopic());
    expect(await isBlankPhone()).toBe(false);
  });
});

describe('Settings → Take the tour', () => {
  async function takeTheTour() {
    const hook = renderHook(() => useTakeTheTour());
    hook.result();
    await settle();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it('on an empty phone starts at Home, returns to Home, and leaves the automatic tour off', async () => {
    await takeTheTour();
    expect(store.getTour()).toMatchObject({ running: true, auto: false, step: 0, mode: 'card' });
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('with a topic and a question starts at New exam (step 5)', async () => {
    await insertTopic(database, buildTopic());
    await insertQuestion(database, buildMultipleQuestion(), 0);
    await takeTheTour();
    expect(store.getTour().step).toBe(4);
  });

  it('with an exam too starts at Study goals (step 9)', async () => {
    await insertTopic(database, buildTopic());
    await insertQuestion(database, buildMultipleQuestion(), 0);
    await insertExamWithFirstAttempt(database, buildExam(), buildAttempt(), []);
    await takeTheTour();
    expect(store.getTour().step).toBe(8);
  });

  it('starts at step 1 when the phone cannot be read, and still goes Home', async () => {
    isDatabaseBroken = true;
    await takeTheTour();
    expect(store.getTour()).toMatchObject({ running: true, step: 0 });
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });
});
