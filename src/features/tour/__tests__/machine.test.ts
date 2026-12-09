import { describe, expect, it } from 'vitest';
import { IDLE, toSave, tourReducer, type TourAction, type TourState } from '../machine';
import { TOUR_LENGTH } from '../steps';

const run = (from: TourState, ...actions: TourAction[]) => actions.reduce(tourReducer, from);

describe('the tour', () => {
  it('opens after setup with the welcome card, automatic', () => {
    const s = run(IDLE, { type: 'startAuto' });
    expect(s).toEqual({ running: true, auto: true, step: 0, mode: 'welcome' });
    expect(toSave(IDLE, s)).toEqual({ auto: true, step: 0 });
  });

  it('turns off for good when skipped', () => {
    const on = run(IDLE, { type: 'startAuto' }, { type: 'begin' }, { type: 'next' });
    const off = tourReducer(on, { type: 'skip' });
    expect(off.running).toBe(false);
    expect(off.auto).toBe(false);
    expect(toSave(on, off)).toEqual({ auto: false, step: 0 });
    // And does not come back on the next launch.
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: false, step: 0 } })).toBe(IDLE);
  });

  it('runs from Settings without turning itself back on', () => {
    const s = run(IDLE, { type: 'startManual', step: 4 });
    expect(s).toMatchObject({ running: true, auto: false, step: 4, mode: 'card' });
    expect(toSave(IDLE, s)).toBeNull();
    const moved = tourReducer(s, { type: 'next' });
    expect(toSave(s, moved)).toBeNull();
    // Stopping it saves nothing either: it was never automatic.
    expect(toSave(moved, tourReducer(moved, { type: 'skip' }))).toBeNull();
  });

  it('comes back where it was only while automatic', () => {
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: true, step: 3 } })).toEqual({
      running: true,
      auto: true,
      step: 3,
      mode: 'card',
    });
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: true, step: 0 } }).mode).toBe('welcome');
    expect(tourReducer(IDLE, { type: 'restore', saved: { auto: true, step: TOUR_LENGTH } })).toBe(IDLE);
  });

  it('does not let a late restore take over a tour already running', () => {
    const manual = run(IDLE, { type: 'startManual', step: 2 });
    expect(tourReducer(manual, { type: 'restore', saved: { auto: true, step: 7 } })).toBe(manual);
  });

  it('saves each step of an automatic tour', () => {
    const a = run(IDLE, { type: 'startAuto' }, { type: 'begin' });
    const b = tourReducer(a, { type: 'next' });
    expect(toSave(a, b)).toEqual({ auto: true, step: 1 });
    // Changing only what is drawn saves nothing.
    expect(toSave(b, tourReducer(b, { type: 'minimize' }))).toBeNull();
  });

  it('ends on the finished card, and finishing turns it off', () => {
    let s = run(IDLE, { type: 'startAuto' }, { type: 'begin' });
    for (let i = 0; i < TOUR_LENGTH; i++) s = tourReducer(s, { type: 'next' });
    expect(s).toMatchObject({ mode: 'finished', step: TOUR_LENGTH, auto: true });
    const done = tourReducer(s, { type: 'finish' });
    expect(done).toMatchObject({ running: false, auto: false });
  });

  it('goes from Show me to the handle when the button is tapped, and back to the card', () => {
    const card = run(IDLE, { type: 'startManual', step: 1 });
    const lit = tourReducer(card, { type: 'showMe' });
    expect(lit.mode).toBe('spotlight');
    const aside = tourReducer(lit, { type: 'targetPressed' });
    expect(aside.mode).toBe('handle');
    // A tap that is not on a lit button does nothing.
    expect(tourReducer(card, { type: 'targetPressed' })).toBe(card);
    expect(tourReducer(aside, { type: 'expand' }).mode).toBe('card');
  });

  it('keeps the step in range', () => {
    const s = run(IDLE, { type: 'startManual', step: 0 }, { type: 'back' });
    expect(s.step).toBe(0);
    expect(tourReducer(s, { type: 'goTo', step: 99 }).step).toBe(TOUR_LENGTH - 1);
  });
});
