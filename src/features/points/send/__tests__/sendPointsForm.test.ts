import { describe, expect, it } from 'vitest';
import { checkSendForm, cleanPointsText, findMaxSendPoints, findPointsError, findRecipientIdError, parsePointsText, pickDefaultPointsText, stepSendPoints } from '../sendPointsForm';

describe('the User ID', () => {
  it('AC10: empty says "empty"; anything but 7 letters and numbers says "invalid"', () => {
    expect(findRecipientIdError('   ')).toBe('empty');
    for (const bad of ['aB3xK9', 'aB3xK9q8', 'aB3-K9q', 'ñB3xK9q', 'aB3 K9q']) expect(findRecipientIdError(bad), bad).toBe('invalid');
  });

  it('accepts 7 letters and numbers, trimming the ends, and never changes case', () => {
    expect(findRecipientIdError('aB3xK9q')).toBeNull();
    expect(findRecipientIdError(' aB3xK9q ')).toBeNull();
    expect(findRecipientIdError('AB3XK9Q')).toBeNull();
  });
});

describe('how many points can be sent', () => {
  it('is the whole points that are sendable, never above 1,000, and unknown while unknown', () => {
    expect(findMaxSendPoints(null)).toBeNull();
    expect(findMaxSendPoints(0)).toBe(0);
    expect(findMaxSendPoints(3)).toBe(0);
    expect(findMaxSendPoints(383)).toBe(95);
    expect(findMaxSendPoints(568)).toBe(142);
    expect(findMaxSendPoints(4_000)).toBe(1_000);
    expect(findMaxSendPoints(40_000)).toBe(1_000);
  });

  it('shows 10 in the box, or the most there is when that is less', () => {
    expect(pickDefaultPointsText(142)).toBe('10');
    expect(pickDefaultPointsText(7)).toBe('7');
    expect(pickDefaultPointsText(0)).toBe('0');
    expect(pickDefaultPointsText(null)).toBe('10');
  });
});

describe('the points box', () => {
  it('keeps what was typed (trimmed) and reads only whole digits, so nothing is silently turned into another number', () => {
    expect(cleanPointsText(' 50 ')).toBe('50');
    expect(parsePointsText('')).toBeNull();
    expect(parsePointsText('0095')).toBe(95);
    for (const text of ['50.0', '1e3', '0x32', '1,2', '-5']) expect(parsePointsText(text), text).toBeNull();
  });

  it('is valid from 1 to the maximum, whole numbers only', () => {
    expect(findPointsError('1', 95)).toBeNull();
    expect(findPointsError('95', 95)).toBeNull();
    expect(findPointsError('96', 95)).toBe('invalid');
    expect(findPointsError('0', 95)).toBe('invalid');
    expect(findPointsError('', 95)).toBe('invalid');
    expect(findPointsError('2.5', 95)).toBe('invalid');
    expect(findPointsError('1', 0)).toBe('invalid');
  });

  it('AC16: the buttons step by one and stay between 1 and the maximum', () => {
    expect(stepSendPoints(10, 1, 95)).toBe(11);
    expect(stepSendPoints(10, -1, 95)).toBe(9);
    expect(stepSendPoints(1, -1, 95)).toBe(1);
    expect(stepSendPoints(95, 1, 95)).toBe(95);
    expect(stepSendPoints(null, 1, 95)).toBe(1);
    expect(stepSendPoints(500, -1, 95)).toBe(95);
  });
});

describe('the whole form', () => {
  it('is valid only with both fields valid, and reports each field on its own', () => {
    expect(checkSendForm('BenC4k9', '50', 95)).toEqual({ recipientIdError: null, pointsError: null, isValid: true });
    expect(checkSendForm('BenC4k', '50', 95)).toEqual({ recipientIdError: 'invalid', pointsError: null, isValid: false });
    expect(checkSendForm('BenC4k9', '96', 95)).toEqual({ recipientIdError: null, pointsError: 'invalid', isValid: false });
    expect(checkSendForm('', '', 95)).toMatchObject({ recipientIdError: 'empty', pointsError: 'invalid', isValid: false });
  });
});
