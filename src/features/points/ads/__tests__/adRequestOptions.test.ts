import { describe, expect, it } from 'vitest';
import { ALLOWED_AD_REQUEST_KEYS, ALLOWED_SSV_KEYS, rewardedRequestOptions } from '../adRequestOptions';

const TOKEN = 'T'.repeat(43);

describe('what an ad request may carry (AC22)', () => {
  it('is non-personalized, with the server token as the only custom data', () => {
    expect(rewardedRequestOptions(TOKEN)).toEqual({ requestNonPersonalizedAdsOnly: true, serverSideVerificationOptions: { customData: TOKEN } });
  });

  it('carries only the allow-listed keys: no keywords, URLs, targeting or user id', () => {
    const options = rewardedRequestOptions(TOKEN);
    expect(Object.keys(options).sort()).toEqual([...ALLOWED_AD_REQUEST_KEYS].sort());
    expect(Object.keys(options.serverSideVerificationOptions)).toEqual([...ALLOWED_SSV_KEYS]);
  });

  it('refuses anything that is not the server\'s own token', () => {
    expect(() => rewardedRequestOptions('ana@example.com')).toThrow();
    expect(() => rewardedRequestOptions('')).toThrow();
    expect(() => rewardedRequestOptions('T'.repeat(42))).toThrow();
  });
});
