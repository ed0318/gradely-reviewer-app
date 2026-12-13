import { Platform } from 'react-native';
import { isMockAdAvailable } from '@/api/mock/mockAdMode';

/** The one ad unit id the dummy gateway answers to. Nothing like a real AdMob id, so it can never be sent to AdMob. */
export const DUMMY_AD_UNIT_ID = 'dummy-rewarded-unit';

/**
 * Google's test rewarded units. They serve test ads that earn nothing and never count as invalid traffic.
 * A development build always uses them, even when a real id is set, so a developer's taps never land on the live
 * units. A production build never does: `app.config.js` refuses to build without the real ones.
 */
const GOOGLE_TEST_REWARDED = {
  android: 'ca-app-pub-3940256099942544/5224354917',
  ios: 'ca-app-pub-3940256099942544/1712485313',
} as const;

/**
 * The rewarded ad unit for this phone, or null when this build has none (no ad can be requested, and the flow ends in
 * an error rather than showing a test ad).
 *
 * Read by literal name: `EXPO_PUBLIC_` values are inlined by the bundler, which does not see `process.env[name]`.
 * Never read in app.json, app.config.js, eas.json or a package.json script (that would change the runtime fingerprint).
 */
export function rewardedAdUnitId(): string | null {
  if (isMockAdAvailable) return DUMMY_AD_UNIT_ID;
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  if (typeof __DEV__ !== 'undefined' && __DEV__) return GOOGLE_TEST_REWARDED[platform];

  const configured = platform === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS : process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID;
  return configured || null;
}
