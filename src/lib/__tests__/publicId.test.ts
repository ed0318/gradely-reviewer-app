import { describe, expect, it } from 'vitest';
import { describeSpokenUserId, isValidPublicId, normalizePublicIdText, spellPublicIdForScreenReader } from '../publicId';

describe('normalizePublicIdText', () => {
  it('trims the ends only and never changes case', () => {
    expect(normalizePublicIdText(' aB3xK9q \n')).toBe('aB3xK9q');
    expect(normalizePublicIdText('aB 3xK9q')).toBe('aB 3xK9q');
  });
});

describe('isValidPublicId', () => {
  it.each(['aB3xK9q', ' aB3xK9q ', 'AAAAAAA', '0000000', 'aB3xK9q\n'])('accepts %j', (text) => {
    expect(isValidPublicId(text)).toBe(true);
  });

  it.each(['', '   ', 'aB3xK9', 'aB3xK9q8', 'aB3-K9q', 'ñB3xK9q', 'aB3 K9q', 'ａB3xK9q', 'aB3xK9q​'])('refuses %j', (text) => {
    expect(isValidPublicId(text)).toBe(false);
  });
});

describe('spellPublicIdForScreenReader', () => {
  it('says each character with its case and digits as words', () => {
    expect(spellPublicIdForScreenReader('aB3xK9q')).toBe('small a, capital B, three, small x, capital K, nine, small q');
  });

  it('spells every digit', () => {
    expect(spellPublicIdForScreenReader('0123456')).toBe('zero, one, two, three, four, five, six');
    expect(spellPublicIdForScreenReader('789')).toBe('seven, eight, nine');
  });

  it('keeps look-alikes apart', () => {
    expect(spellPublicIdForScreenReader('0Ol1I')).toBe('zero, capital O, small l, one, capital I');
  });

  it('prefixes the row label', () => {
    expect(describeSpokenUserId('aB3xK9q')).toBe('User ID: small a, capital B, three, small x, capital K, nine, small q');
  });
});
