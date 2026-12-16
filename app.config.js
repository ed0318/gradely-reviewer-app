/**
 * app.json, plus what depends on the environment.
 *
 *  1. Google sign-in on iPhone: its plugin needs the iOS client id reversed as
 *     a URL scheme, derived here from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID.
 *  2. A guard for store builds and updates: a release that points at a
 *     development or plain-http API, or carries a secret RevenueCat key, fails
 *     here rather than on a student's phone. The same guard checks the AdMob
 *     ids: a release needs both rewarded units and real (not Google sample) app ids.
 *
 * Changing any of these needs a new native build (`npx expo prebuild`).
 */
module.exports = ({ config }) => {
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

  assertReleaseEnvironment(config);

  const plugins = (config.plugins ?? []).map((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    if (name !== '@react-native-google-signin/google-signin' || !googleIosClientId) return plugin;

    // 1234-abc.apps.googleusercontent.com → com.googleusercontent.apps.1234-abc
    const iosUrlScheme = `com.googleusercontent.apps.${googleIosClientId.replace('.apps.googleusercontent.com', '')}`;
    return [name, { iosUrlScheme }];
  });

  return { ...config, plugins };
};

function assertReleaseEnvironment(config) {
  const profile = process.env.EAS_BUILD_PROFILE ?? '';
  const isRelease = profile === 'production' || process.env.REVIEWER_RELEASE === '1';

  // Only a development build may carry the dummy API; a preview build goes to testers.
  if (!isRelease) {
    if (profile === 'preview' && process.env.EXPO_PUBLIC_API_MOCK === '1') {
      throw new Error('Refusing to make a preview build: EXPO_PUBLIC_API_MOCK is on. Testers need the real API.');
    }
    return;
  }

  const api = process.env.EXPO_PUBLIC_API_URL ?? '';
  const problems = [];

  if (process.env.EXPO_PUBLIC_API_MOCK === '1') {
    problems.push('EXPO_PUBLIC_API_MOCK is on: the build would answer from the dummy server, not the real API.');
  }

  if (!/^https:\/\//i.test(api)) {
    problems.push('EXPO_PUBLIC_API_URL must be the public https address of the API.');
  } else if (/localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.|\.local\b/i.test(api)) {
    problems.push(`EXPO_PUBLIC_API_URL (${api}) is a development address.`);
  }

  // EXPO_PUBLIC_ values are inlined into the bundle: only public SDK keys belong here.
  for (const name of ['EXPO_PUBLIC_REVENUECAT_ANDROID_KEY', 'EXPO_PUBLIC_REVENUECAT_IOS_KEY']) {
    const key = process.env[name];
    if (key && /^sk_/i.test(key)) {
      problems.push(`${name} is a RevenueCat SECRET key (sk_…). Use the public SDK key (appl_… / goog_…) and rotate this one.`);
    } else if (key && /^test_/i.test(key)) {
      problems.push(`${name} is a RevenueCat Test Store key, which takes no money. Use the real store's public key.`);
    }
  }

  problems.push(...findAdMobProblems(process.env, config));

  if (problems.length > 0) {
    throw new Error(`Refusing to make a production build or update:\n - ${problems.join('\n - ')}`);
  }
}

/** Reviewer's own AdMob publisher: the one in https://gradely.ph/app-ads.txt, shared with Gradely. */
const ADMOB_PUBLISHER_ID = '7865145800181709';
/** Google's sample publisher: its app and unit ids serve test ads that earn nothing. */
const ADMOB_SAMPLE_PUBLISHER_ID = '3940256099942544';
/**
 * Reviewer's own rewarded units, whose server-side verification URL is reviewer-api. The teacher app's units share
 * the publisher, so a prefix check alone let them into a Reviewer build (16 Dec 2026: no callback, no points).
 */
const REWARDED_UNITS = {
  EXPO_PUBLIC_ADMOB_REWARDED_ANDROID: `ca-app-pub-${ADMOB_PUBLISHER_ID}/3226392468`,
  EXPO_PUBLIC_ADMOB_REWARDED_IOS: `ca-app-pub-${ADMOB_PUBLISHER_ID}/1520935263`,
};

/**
 * The AdMob guard for a release (AC25): both rewarded unit ids are set, are not Google's samples and belong to
 * Reviewer's publisher, and app.json carries real app ids. Reads the environment and app.json only and writes
 * nothing into the config, so the runtime fingerprint is the same whatever the environment holds.
 */
function findAdMobProblems(env, config) {
  const problems = [];

  for (const [name, expected] of Object.entries(REWARDED_UNITS)) {
    const unit = (env[name] ?? '').trim();
    if (!unit) {
      problems.push(`${name} is empty: the build would have no ad unit, so Earn points could never show an ad.`);
    } else if (unit.includes(ADMOB_SAMPLE_PUBLISHER_ID)) {
      problems.push(`${name} (${unit}) is a Google sample ad unit. Use Reviewer's own rewarded unit.`);
    } else if (unit !== expected) {
      problems.push(`${name} (${unit}) is not Reviewer's rewarded unit ${expected}: its ads would never call reviewer-api.`);
    }
  }

  const adsPlugin = (config.plugins ?? []).find((plugin) => Array.isArray(plugin) && plugin[0] === 'react-native-google-mobile-ads');
  if (!adsPlugin) {
    problems.push('app.json has no react-native-google-mobile-ads plugin entry, so the build would have no AdMob app ids.');
  } else {
    for (const key of ['androidAppId', 'iosAppId']) {
      const appId = String(adsPlugin[1]?.[key] ?? '');
      if (!appId) problems.push(`app.json ${key} is empty.`);
      else if (appId.includes(ADMOB_SAMPLE_PUBLISHER_ID)) problems.push(`app.json ${key} (${appId}) is a Google sample app id.`);
      else if (!appId.startsWith(`ca-app-pub-${ADMOB_PUBLISHER_ID}~`)) problems.push(`app.json ${key} (${appId}) is not an app of publisher ${ADMOB_PUBLISHER_ID}.`);
    }
  }

  return problems;
}
