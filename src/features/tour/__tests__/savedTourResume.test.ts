import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDLE, tourReducer } from '../machine';

/**
 * D11 (decided 12 Dec): a `tour.json` from the 8-step build that was saved part-way resumes on the step card, never on
 * the welcome card, even when the first step not done turns out to be step 1. A file saved before step 1 still welcomes.
 */

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const TOUR_URI = 'file:///documents/tour.json';
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const fs = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');

const empty = { topicCount: 0, questionCount: 0, examCount: 0, hasStudyGoal: false };
const everything = { topicCount: 3, questionCount: 9, examCount: 2, hasStudyGoal: true };

async function restoreFrom(file: object, progress: typeof empty) {
  await store.forgetTourOnPhone();
  fs.resetFakeFileSystem();
  fs.writeFakeFile(TOUR_URI, JSON.stringify(file));
  store.restoreTour(async () => false, async () => progress);
  await settle();
}

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => undefined));

describe('the machine restoring a saved tour', () => {
  it('opens the welcome card at step 1 only for a person who never got past it', () => {
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: true, step: 0 } }).mode).toBe('welcome');
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: true, step: 0 }, wasPartWay: false }).mode).toBe('welcome');
  });

  it('opens the step card at step 1 for a person who was part-way', () => {
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: true, step: 0 }, wasPartWay: true })).toMatchObject({ running: true, auto: true, step: 0, mode: 'card' });
  });
});

describe('an old tour.json for a person part-way through (D11)', () => {
  it('on a phone with nothing made yet, resumes on the Home card, not the welcome', async () => {
    await restoreFrom({ auto: true, step: 6 }, empty);
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'card' });
  });

  it('on a phone with every tick earned, resumes on the Home card too', async () => {
    await restoreFrom({ auto: true, step: 3 }, everything);
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'card' });
  });

  it('on a phone with topics and questions, resumes on the first step not done as a card', async () => {
    await restoreFrom({ auto: true, step: 2 }, { ...empty, topicCount: 1, questionCount: 2 });
    expect(store.getTour()).toMatchObject({ running: true, step: 4, mode: 'card' });
  });

  it('a file saved before step 1 (the welcome card was still showing) welcomes again', async () => {
    await restoreFrom({ auto: true, step: 0 }, empty);
    expect(store.getTour()).toMatchObject({ running: true, step: 0, mode: 'welcome' });
  });

  it('a file from this build at step 1 is unchanged: it welcomes', async () => {
    await restoreFrom({ auto: true, step: 0, length: 12 }, empty);
    expect(store.getTour()).toMatchObject({ running: true, step: 0, mode: 'welcome' });
  });
});
