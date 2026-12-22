import { describe, expect, it } from 'vitest';
import { AD_REQUEST_CONFIGURATION } from '../adRequestConfiguration';

describe('the ad request configuration (reviewer-adults-only, D2)', () => {
  it('is exactly this object: G, not child-directed, not under the age of consent', () => {
    expect({ ...AD_REQUEST_CONFIGURATION }).toEqual({
      maxAdContentRating: 'G',
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    });
  });

  it('is frozen, so nothing can loosen it after the fact', () => {
    expect(Object.isFrozen(AD_REQUEST_CONFIGURATION)).toBe(true);
  });
});
