import { describe, expect, it } from 'vitest';
import { describeStillFailingNote, retryPhaseAfterAnswer } from '../retryPhase';

describe('retryPhaseAfterAnswer', () => {
  it('a success ends the retry', () => {
    expect(retryPhaseAfterAnswer('retrying', true)).toBe('idle');
    expect(retryPhaseAfterAnswer('failedAgain', true)).toBe('idle');
  });

  it('a failure after a Try again is "failed again"', () => {
    expect(retryPhaseAfterAnswer('retrying', false)).toBe('failedAgain');
    expect(retryPhaseAfterAnswer('failedAgain', false)).toBe('failedAgain');
  });

  it('a failure nobody retried (first open, a screen coming back to the front) is not "again"', () => {
    expect(retryPhaseAfterAnswer('idle', false)).toBe('idle');
  });
});

describe('describeStillFailingNote', () => {
  it('says nothing before a Try again and while it runs', () => {
    expect(describeStillFailingNote('offline', 'idle')).toBeNull();
    expect(describeStillFailingNote('offline', 'retrying')).toBeNull();
  });

  it('says still no connection when offline, and a server note for an error', () => {
    expect(describeStillFailingNote('offline', 'failedAgain')).toMatchObject({ icon: 'wifi', text: expect.stringContaining('Still no connection') });
    expect(describeStillFailingNote('error', 'failedAgain')).toMatchObject({ icon: 'error', text: expect.stringContaining('Still not working') });
  });
});
