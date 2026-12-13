import { describe, expect, it } from 'vitest';
import { launchUpdateDecision, settleLaunchPhone, UNDECIDED_LAUNCH_PHONE, type LaunchPhone } from '../otaLaunchRule';

const freshPhone = { builtIn: true, emptyPhone: true, timedOut: false, pending: false, busy: false, settled: false };

describe('launchUpdateDecision', () => {
  it('holds the splash on a fresh phone while the launch check has not answered', () => {
    expect(launchUpdateDecision(freshPhone)).toEqual({ hold: true, putInNow: false });
  });

  it('holds while the update downloads', () => {
    expect(launchUpdateDecision({ ...freshPhone, busy: true })).toEqual({ hold: true, putInNow: false });
  });

  it('restarts into a downloaded update behind the splash, with no modal', () => {
    expect(launchUpdateDecision({ ...freshPhone, pending: true })).toEqual({ hold: true, putInNow: true });
  });

  it('lets the app open once the check finds nothing, or fails offline', () => {
    expect(launchUpdateDecision({ ...freshPhone, settled: true })).toEqual({ hold: false, putInNow: false });
  });

  it('stops waiting when the wait runs out', () => {
    expect(launchUpdateDecision({ ...freshPhone, busy: true, timedOut: true })).toEqual({ hold: false, putInNow: false });
  });

  it('never waits for someone signed in on the phone', () => {
    expect(launchUpdateDecision({ ...freshPhone, emptyPhone: false, pending: true })).toEqual({ hold: false, putInNow: false });
  });

  it('never waits on a phone already running a downloaded update', () => {
    expect(launchUpdateDecision({ ...freshPhone, builtIn: false, pending: true })).toEqual({ hold: false, putInNow: false });
  });

  it('decides nothing until the session and version check are read back', () => {
    expect(launchUpdateDecision({ ...freshPhone, emptyPhone: null, pending: true })).toEqual({ hold: false, putInNow: false });
  });
});

describe('settleLaunchPhone', () => {
  const answers = (sequence: Array<boolean | null>): LaunchPhone =>
    sequence.reduce(settleLaunchPhone, UNDECIDED_LAUNCH_PHONE);

  it('stays undecided until the first real answer', () => {
    expect(answers([null, null])).toEqual({ decided: false, empty: null });
  });

  it('keeps a fresh phone fresh after it signs in', () => {
    expect(answers([null, true, false]).empty).toBe(true);
  });

  it('asks a phone that was signed in at launch, even after it signs out and in again', () => {
    // signed in at launch, then signed out (or a refused token), then signed in again
    const launchPhone = answers([null, false, true, false]);
    expect(launchPhone.empty).toBe(false);
    // The modal shows (the phone is not a fresh one) and there is no quiet restart or splash hold.
    expect(launchUpdateDecision({ ...freshPhone, emptyPhone: launchPhone.empty, pending: true })).toEqual({
      hold: false,
      putInNow: false,
    });
  });
});
