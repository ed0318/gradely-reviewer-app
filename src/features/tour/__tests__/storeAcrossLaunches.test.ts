import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The tour's decisions across real relaunches (TA4, TA5, T-D3): each "launch" is a fresh store module over
 * the same `tour.json`, as a killed and reopened app would be. Also `tour.json` from another version, and
 * the setup-finish race between the host's launch check and `startTourOnFreshPhone`.
 */

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const TOUR_URI = 'file:///documents/tour.json';
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const fs = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');
/** The phone's progress, for a saved tour from another build. These tests keep it empty. */
const readNothing = async () => ({ topicCount: 0, questionCount: 0, examCount: 0, hasStudyGoal: false });

/** Kills the app and opens it again: what was in memory goes (as a hand-over's reset does), the file stays. */
async function relaunch(): Promise<void> {
  const kept = fs.readFakeFile(TOUR_URI);
  await store.forgetTourOnPhone();
  if (kept !== undefined) fs.writeFakeFile(TOUR_URI, kept);
}

/** A phone opening for the first time this launch, with this file (or none). */
async function freshPhoneWithFile(text: string | null): Promise<void> {
  await store.forgetTourOnPhone();
  fs.resetFakeFileSystem();
  if (text !== null) fs.writeFakeFile(TOUR_URI, text);
}

const savedFile = () => JSON.parse(fs.readFakeFile(TOUR_URI) ?? 'null') as unknown;

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await freshPhoneWithFile(null);
});

describe('across launches', () => {
  it('a skipped tour never opens by itself again, even on a blank phone or after setup runs again (TA4)', async () => {
    await store.startTourOnFreshPhone();
    store.dispatchTour({ type: 'begin' });
    store.dispatchTour({ type: 'skip' });
    await settle();
    expect(savedFile()).toEqual({ auto: false, step: 0, length: 12 });

    await relaunch();
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);

    // A tester sent back through setup on the same phone.
    await store.startTourOnFreshPhone();
    expect(store.getTour().running).toBe(false);
  });

  it('an automatic tour killed at step 6 comes back at step 6 as a card (TA5)', async () => {
    await store.startTourOnFreshPhone();
    store.dispatchTour({ type: 'begin' });
    store.dispatchTour({ type: 'goTo', step: 5 });
    store.dispatchTour({ type: 'minimize' });
    await settle();

    await relaunch();
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 5, mode: 'card' });
  });

  it('a tour from Settings killed part-way does not come back, and does not start on a blank phone (TA5)', async () => {
    store.dispatchTour({ type: 'startManual', step: 4 });
    store.dispatchTour({ type: 'next' });
    await settle();

    await relaunch();
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);
  });

  it('a finished tour stays finished on the next launch', async () => {
    await store.startTourOnFreshPhone();
    store.dispatchTour({ type: 'begin' });
    store.dispatchTour({ type: 'goTo', step: 11 });
    store.dispatchTour({ type: 'next' });
    expect(store.getTour().mode).toBe('finished');
    store.dispatchTour({ type: 'finish' });
    await settle();

    await relaunch();
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);
  });
});

describe('the setup-finish race', () => {
  it('the host checking at launch and setup starting the tour open one welcome, and later steps are not reset', async () => {
    // Home mounts the host (launch check) in the same moment setup asks for the tour.
    store.restoreTour(async () => true, readNothing);
    await store.startTourOnFreshPhone();
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'welcome' });

    store.dispatchTour({ type: 'begin' });
    store.dispatchTour({ type: 'next' });
    await settle();
    expect(store.getTour()).toMatchObject({ step: 1, mode: 'card' });
    expect(savedFile()).toEqual({ auto: true, step: 1, length: 12 });
  });

  it('setup finishing with a first topic still opens the welcome (the blank check is only for launches)', async () => {
    store.restoreTour(async () => false, readNothing);
    await store.startTourOnFreshPhone();
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, mode: 'welcome' });
  });
});

describe('tour.json from another version or hand-edited', () => {
  it('reads known fields and ignores a version field it does not know', async () => {
    await freshPhoneWithFile('{"version":2,"auto":true,"step":3,"length":12,"seenAt":1}');
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 3, mode: 'card' });
  });

  it('treats a different shape as never decided: a blank phone gets the welcome, a phone with topics does not', async () => {
    await freshPhoneWithFile('{"v":2,"tour":{"auto":true,"step":3}}');
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'welcome' });

    await freshPhoneWithFile('{"v":2,"tour":{"auto":true,"step":3}}');
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);
  });

  it('keeps an out-of-range step in range: past the end ends it, below zero is the welcome, a fraction rounds down', async () => {
    await freshPhoneWithFile('{"auto":true,"step":99,"length":12}');
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);

    await freshPhoneWithFile('{"auto":true,"step":-3,"length":12}');
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, step: 0, mode: 'welcome' });

    await freshPhoneWithFile('{"auto":true,"step":2.7,"length":12}');
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, step: 2, mode: 'card' });
  });

  it('a file saved by the 8-step build resumes at the first step not done, with auto kept, and is saved with the new length (D11)', async () => {
    await freshPhoneWithFile('{"auto":true,"step":6}');
    store.restoreTour(async () => true, async () => ({ topicCount: 2, questionCount: 5, examCount: 0, hasStudyGoal: false }));
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 4, mode: 'card' });
    store.dispatchTour({ type: 'next' });
    await settle();
    expect(savedFile()).toEqual({ auto: true, step: 5, length: 12 });
  });

  it('a corrupt file never throws into the app', async () => {
    await freshPhoneWithFile('\u0000\u0001garbage{');
    expect(() => store.restoreTour(async () => false, readNothing)).not.toThrow();
    await settle();
    expect(store.getTour().running).toBe(false);
  });
});
