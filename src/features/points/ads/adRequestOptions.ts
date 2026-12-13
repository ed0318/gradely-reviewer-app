/**
 * What an ad request may say, and nothing more (a port of gradely-app's file).
 *
 * Every request the app makes to the ads network is built here and nowhere
 * else, so what leaves the phone can be read in one place. Non-personalized
 * only. No keywords, content URL, neighbouring URLs, custom targeting,
 * publisher-provided ID or signals, and no `userId`: nothing about the student,
 * their topics, questions or exams goes in an ad request. The one other value
 * is the one-time token the server issued, which AdMob hands back to the server
 * as `custom_data` and which means nothing to anyone else.
 *
 * `adRequestOptions.test.ts` holds this to an allow-list.
 */

/** The only keys an ad request carries, at the top and inside `serverSideVerificationOptions`. */
export const ALLOWED_AD_REQUEST_KEYS = ['requestNonPersonalizedAdsOnly', 'serverSideVerificationOptions'] as const;
export const ALLOWED_SSV_KEYS = ['customData'] as const;

export type RewardedRequestOptions = {
  readonly requestNonPersonalizedAdsOnly: true;
  readonly serverSideVerificationOptions: { readonly customData: string };
};

/** What the server's token looks like: 32 random bytes, base64url. */
export const AD_TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

/** The request for one rewarded ad. Refuses anything that is not the server's own token. */
export function rewardedRequestOptions(token: string): RewardedRequestOptions {
  if (!AD_TOKEN_SHAPE.test(token)) throw new Error('An ad request carries only the token the server issued.');

  return Object.freeze({
    requestNonPersonalizedAdsOnly: true,
    serverSideVerificationOptions: Object.freeze({ customData: token }),
  });
}
