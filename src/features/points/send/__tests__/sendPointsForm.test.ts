import { describe, expect, it } from 'vitest';
import { checkSendForm, cleanPointsText, findEmailError, findMaxSendPoints, findPointsError, isValidEmail, normalizeEmail, parsePointsText, pickDefaultPointsText, stepSendPoints } from '../sendPointsForm';

describe('the email', () => {
  it('is trimmed and lower-cased before it is compared or sent', () => {
    expect(normalizeEmail('  Ben@Example.COM ')).toBe('ben@example.com');
  });

  it('needs one @, a name, and a dot in the domain', () => {
    for (const good of ['ben@example.com', ' a.b+c@mail.example.ph ']) expect(isValidEmail(good), good).toBe(true);
    for (const bad of ['', 'ben', 'ben@', '@example.com', 'ben@example', 'ben@@example.com', 'be n@example.com', 'ben@example.']) expect(isValidEmail(bad), bad).toBe(false);
  });

  it('is at most 254 characters', () => {
    const longest = `${'a'.repeat(242)}@example.com`;
    expect(longest).toHaveLength(254);
    expect(isValidEmail(longest)).toBe(true);
    expect(isValidEmail(`a${longest}`)).toBe(false);
  });

  it('says "empty" for nothing and "invalid" for a bad one', () => {
    expect(findEmailError('   ')).toBe('empty');
    expect(findEmailError('ben@')).toBe('invalid');
    expect(findEmailError('ben@example.com')).toBeNull();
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
    expect(checkSendForm('ben@example.com', '50', 95)).toEqual({ emailError: null, pointsError: null, isValid: true });
    expect(checkSendForm('ben', '50', 95)).toEqual({ emailError: 'invalid', pointsError: null, isValid: false });
    expect(checkSendForm('ben@example.com', '96', 95)).toEqual({ emailError: null, pointsError: 'invalid', isValid: false });
    expect(checkSendForm('', '', 95)).toMatchObject({ emailError: 'empty', pointsError: 'invalid', isValid: false });
  });
});
