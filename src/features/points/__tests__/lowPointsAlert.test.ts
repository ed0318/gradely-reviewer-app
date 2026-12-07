import { describe, expect, it } from 'vitest';
import { decideLowPointsAlert, type LowPointsState } from '../lowPointsAlert';

const ARMED: LowPointsState = { isAlertOn: true, thresholdUnits: 40, isAlerted: false };

describe('the low-points alert', () => {
  it('rings once when a charge takes the balance below the number', () => {
    expect(decideLowPointsAlert(ARMED, 39)).toBe('send');
  });

  it('does not ring at the number itself or above it', () => {
    expect(decideLowPointsAlert(ARMED, 40)).toBe('none');
    expect(decideLowPointsAlert(ARMED, 400)).toBe('none');
  });

  it('does not ring again while the balance stays below', () => {
    expect(decideLowPointsAlert({ ...ARMED, isAlerted: true }, 30)).toBe('none');
  });

  it('re-arms once the balance is back at the number or above, then rings again below', () => {
    const alerted = { ...ARMED, isAlerted: true };
    expect(decideLowPointsAlert(alerted, 40)).toBe('rearm');
    expect(decideLowPointsAlert({ ...alerted, isAlerted: false }, 10)).toBe('send');
  });

  it('stays quiet when switched off', () => {
    expect(decideLowPointsAlert({ ...ARMED, isAlertOn: false }, 1)).toBe('none');
  });
});
