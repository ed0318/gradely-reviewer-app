import { describe, expect, it } from 'vitest';
import { buildAdRequestConfiguration, isSameAdRequestConfiguration } from '../adRequestConfiguration';

const PERSONALIZATION = { publisherPrivacyPersonalizationState: 'disabled' };

describe('the ad request configuration (Ed, 13 and 16 Dec)', () => {
  it('13 and up, Android: G, not child-directed, not under age of consent, exactly this object', () => {
    expect({ ...buildAdRequestConfiguration('android', false) }).toEqual({ maxAdContentRating: 'G', tagForChildDirectedTreatment: false, tagForUnderAgeOfConsent: false, ...PERSONALIZATION });
  });

  it('13 and up, iOS: T, the rest identical', () => {
    expect({ ...buildAdRequestConfiguration('ios', false) }).toEqual({ maxAdContentRating: 'T', tagForChildDirectedTreatment: false, tagForUnderAgeOfConsent: false, ...PERSONALIZATION });
  });

  it('under 13, Android: G, child-directed and under the age of consent (AC14)', () => {
    expect({ ...buildAdRequestConfiguration('android', true) }).toEqual({ maxAdContentRating: 'G', tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, ...PERSONALIZATION });
  });

  it('under 13, iOS: PG, child-directed and under the age of consent (AC14)', () => {
    expect({ ...buildAdRequestConfiguration('ios', true) }).toEqual({ maxAdContentRating: 'PG', tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, ...PERSONALIZATION });
  });

  it('is frozen, so nothing can loosen it after the fact', () => {
    expect(Object.isFrozen(buildAdRequestConfiguration('android', true))).toBe(true);
    expect(Object.isFrozen(buildAdRequestConfiguration('ios', false))).toBe(true);
  });

  it('tells one configuration from another', () => {
    const under13 = buildAdRequestConfiguration('ios', true);
    expect(isSameAdRequestConfiguration(null, under13)).toBe(false);
    expect(isSameAdRequestConfiguration(buildAdRequestConfiguration('ios', true), under13)).toBe(true);
    expect(isSameAdRequestConfiguration(buildAdRequestConfiguration('ios', false), under13)).toBe(false);
  });
});
