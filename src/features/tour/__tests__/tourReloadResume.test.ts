import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tourReducer, toSave, IDLE } from '../machine';
import { parseSavedTour } from '../tourFile';

/**
 * Android device pass, 12 Dec: with 1 of 12 steps done a JS reload brought the welcome card back. A person who
 * tapped Start tour on the welcome card, and is still on step 1, saved nothing (the step did not change), so the
 * file looked like one that was never welcomed. The file now notes that the welcome was passed (`welcomed`).
 */

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const TOUR_URI = 'file:///documents/tour.json';
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const fs = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');
const readNothing = async () => ({ topicCount: 1, questionCount: 0, examCount: 0, hasStudyGoal: false });

async function relaunch(): Promise<void> {
  const kept = fs.readFakeFile(TOUR_URI);
  await store.forgetTourOnPhone();
  if (kept !== undefined) fs.writeFakeFile(TOUR_URI, kept);
}

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await store.forgetTourOnPhone();
  fs.resetFakeFileSystem();
});

describe('a reload after Start tour, still on step 1', () => {
  it('resumes on the step card, not the welcome card', async () => {
    await store.startTourOnFreshPhone();
    store.dispatchTour({ type: 'begin' });
    store.dispatchTour({ type: 'minimize' });
    await settle();

    await relaunch();
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'card' });
  });

  it('a reload while the welcome card is still showing welcomes again', async () => {
    await store.startTourOnFreshPhone();
    await settle();

    await relaunch();
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0, mode: 'welcome' });
  });

  it('a file from before this fix, at step 1 with no note, still welcomes', async () => {
    fs.writeFakeFile(TOUR_URI, JSON.stringify({ auto: true, step: 0, length: 12 }));
    store.restoreTour(async () => false, readNothing);
    await settle();
    expect(store.getTour()).toMatchObject({ step: 0, mode: 'welcome' });
  });
});

describe('what is saved', () => {
  const welcome = tourReducer(IDLE, { type: 'startAuto' });

  it('leaving the welcome card is saved even though the step stays 1', () => {
    const begun = tourReducer(welcome, { type: 'begin' });
    expect(toSave(welcome, begun)).toEqual({ auto: true, step: 0, length: 12, welcomed: true });
  });

  it('a move that changes nothing is not saved again', () => {
    const begun = tourReducer(welcome, { type: 'begin' });
    expect(toSave(begun, tourReducer(begun, { type: 'minimize' }))).toBeNull();
  });

  it('reads the note back, and ignores anything that is not true', () => {
    expect(parseSavedTour('{"auto":true,"step":0,"length":12,"welcomed":true}')).toEqual({ auto: true, step: 0, length: 12, welcomed: true });
    expect(parseSavedTour('{"auto":true,"step":0,"length":12,"welcomed":"yes"}')).toEqual({ auto: true, step: 0, length: 12 });
  });
});
