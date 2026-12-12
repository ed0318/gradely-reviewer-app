import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const TOUR_URI = 'file:///documents/tour.json';
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const store = await import('../store');
/** The phone's progress, for a saved tour from another build. These tests keep it empty. */
const readNothing = async () => ({ topicCount: 0, questionCount: 0, examCount: 0, hasStudyGoal: false });

// One store for the file: every test starts from a phone that never decided, as a hand-over leaves it.
beforeEach(async () => {
  resetFakeFileSystem();
  await store.forgetTourOnPhone();
});

describe('setup just finished', () => {
  it('opens the tour on its own, from the welcome card, and keeps that on the phone', async () => {
    await store.startTourOnFreshPhone();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'welcome' });
    await settle();
    expect(JSON.parse(readFakeFile(TOUR_URI) ?? '')).toEqual({ auto: true, step: 0, length: 12 });
  });
});

describe('setup finishing on a phone that already decided', () => {
  it.each([
    ['skipped or finished', { auto: false, step: 0 }],
    ['left part-way', { auto: true, step: 3 }],
  ])('does not start the tour again when it was %s', async (_label, saved) => {
    writeFakeFile(TOUR_URI, JSON.stringify(saved));
    await store.startTourOnFreshPhone();
    expect(store.getTour().running).toBe(false);
    expect(JSON.parse(readFakeFile(TOUR_URI) ?? '')).toEqual(saved);
  });

  it('starts it when the file is damaged, which reads as never decided', async () => {
    writeFakeFile(TOUR_URI, '{"auto":');
    await store.startTourOnFreshPhone();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, mode: 'welcome' });
  });
});

describe('opening the app', () => {
  it('opens the tour on a phone that never decided, while it has no topics', async () => {
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, mode: 'welcome' });
  });

  it('leaves a phone that holds topics alone', async () => {
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);
  });

  it('leaves the phone alone when the blank check fails', async () => {
    store.restoreTour(async () => Promise.reject(new Error('database')), readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);
  });

  it('never reopens a tour that was skipped on this phone, even when it is blank', async () => {
    writeFakeFile(TOUR_URI, JSON.stringify({ auto: false, step: 0 }));
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour().running).toBe(false);
  });

  it('reopens an automatic tour left part-way, at its step', async () => {
    writeFakeFile(TOUR_URI, JSON.stringify({ auto: true, step: 4, length: 12 }));
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 4, mode: 'card' });
  });

  it('treats a malformed file as never decided', async () => {
    writeFakeFile(TOUR_URI, '{"auto":');
    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, mode: 'welcome' });
  });

  it('reads the file only once per launch', async () => {
    const isBlankPhone = vi.fn(async () => true);
    store.restoreTour(isBlankPhone, readNothing);
    store.restoreTour(isBlankPhone, readNothing);
    await settle();
    expect(isBlankPhone).toHaveBeenCalledTimes(1);
  });

  it('counts a run from Settings as a decision, without turning the automatic tour on', async () => {
    store.dispatchTour({ type: 'startManual', step: 2 });
    await settle();
    expect(JSON.parse(readFakeFile(TOUR_URI) ?? '')).toEqual({ auto: false, step: 0, length: 12 });
    expect(store.getTour()).toMatchObject({ running: true, auto: false, step: 2 });
  });

  it('keeps the place of an automatic tour step by step, and skipping saves auto off for good', async () => {
    await store.startTourOnFreshPhone();
    store.dispatchTour({ type: 'begin' });
    store.dispatchTour({ type: 'next' });
    await settle();
    expect(JSON.parse(readFakeFile(TOUR_URI) ?? '')).toEqual({ auto: true, step: 1, length: 12 });
    store.dispatchTour({ type: 'skip' });
    await settle();
    expect(JSON.parse(readFakeFile(TOUR_URI) ?? '')).toEqual({ auto: false, step: 0, length: 12 });
    expect(store.getTour().running).toBe(false);
  });
});

describe('a hand-over', () => {
  it('forgets the tour: the file goes, the state resets, and the next launch check can start it again', async () => {
    await store.startTourOnFreshPhone();
    await settle();
    expect(readFakeFile(TOUR_URI)).toBeDefined();

    await store.forgetTourOnPhone();
    expect(readFakeFile(TOUR_URI)).toBeUndefined();
    expect(store.getTour().running).toBe(false);

    store.restoreTour(async () => true, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, mode: 'welcome' });
  });
});
