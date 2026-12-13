import { describe, expect, it } from 'vitest';
import { buildAdRequestConfiguration } from '../adRequestConfiguration';

describe('the ad request configuration (Ed, 13 Dec: G on Android, T on iOS)', () => {
  it('Android: max rating G, exactly this object', () => {
    expect({ ...buildAdRequestConfiguration('android') }).toEqual({
      maxAdContentRating: 'G',
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
      publisherPrivacyPersonalizationState: 'disabled',
    });
  });

  it('iOS: max rating T, the rest identical', () => {
    expect({ ...buildAdRequestConfiguration('ios') }).toEqual({
      maxAdContentRating: 'T',
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
      publisherPrivacyPersonalizationState: 'disabled',
    });
  });

  it('is frozen, so nothing can loosen it after the fact', () => {
    expect(Object.isFrozen(buildAdRequestConfiguration('android'))).toBe(true);
  });
});
