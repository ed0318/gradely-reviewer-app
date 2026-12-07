import { describe, expect, it } from 'vitest';
import { describeSendable, describeSendRow } from '../../hubView';
import { checkSendForm, findMaxSendPoints, findPointsError, pickDefaultPointsText } from '../sendPointsForm';
import { createInitialSendState, readPointsText, sendReducer } from '../sendPointsState';
import { describePointsError } from '../sendWords';

/**
 * Send form edges the step tests do not reach: the amount that can be sent is
 * unknown (offline at launch, nothing cached), and the Finance rules' V15
 * input vectors typed or pasted into the points box.
 */

describe('Send with the amount unknown (offline, nothing cached)', () => {
  const maxPoints = findMaxSendPoints(null);

  it('has no maximum and no "can send" line, so the form shows its loading bar and the hub row stays neutral', () => {
    expect(maxPoints).toBeNull();
    expect(describeSendable(null)).toBeNull();
    expect(describeSendRow(null)).toBe('To anyone with a Gradely Reviewer account');
    expect(pickDefaultPointsText(maxPoints)).toBe('10');
  });

  // FINDING (QA 7 Dec): with the amount unknown, the client check drops the 1,000 cap.
  it('still refuses more than 1,000 points, the per-send cap, before any request', () => {
    expect(findPointsError('1001', maxPoints)).toBe('invalid');
    expect(checkSendForm('ben@example.com', '9999', maxPoints).isValid).toBe(false);
  });

  // FINDING (QA 7 Dec): the message reads "from 1 to 0" when the maximum is unknown.
  it('never tells the user to enter a number "from 1 to 0"', () => {
    expect(describePointsError('invalid', maxPoints)).not.toContain('from 1 to 0');
  });
});

describe('V15: what the points box accepts', () => {
  /** Types (or pastes) `text` into the box, then checks it the way Continue does. */
  function typeAndCheck(text: string, sendableUnits = 6_080) {
    const state = sendReducer(createInitialSendState(), { type: 'points_edited', text });
    const max = findMaxSendPoints(sendableUnits);
    const shown = readPointsText(state, pickDefaultPointsText(max));
    return { shown, error: findPointsError(shown, max) };
  }

  it('takes " 50 " as 50', () => {
    expect(typeAndCheck(' 50 ')).toEqual({ shown: '50', error: null });
  });

  it('refuses 0 (min 1) and 1001 (max 1,000) even with 1,520 points sendable', () => {
    expect(typeAndCheck('0').error).toBe('invalid');
    expect(typeAndCheck('1001').error).toBe('invalid');
    expect(typeAndCheck('1000').error).toBeNull();
  });

  // FINDING (QA 7 Dec): the box strips the non-digits, so "50.0" becomes 500, "1e3" 13 and "0x32" 32, all accepted.
  it.each(['50.0', '1e3', '0x32'])('refuses %s rather than turning it into another number', (text) => {
    expect(typeAndCheck(text).error).toBe('invalid');
  });
});
