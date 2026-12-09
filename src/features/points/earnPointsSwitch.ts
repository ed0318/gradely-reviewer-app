/** Only the exact string "true" turns Earn points on; missing, empty or anything else is off. */
export function resolveEarnPointsOn(value: string | undefined): boolean {
  return value === 'true';
}

// Expo inlines EXPO_PUBLIC_* at bundle time, but only for this literal form: no
// destructuring and no `process.env[name]`. Never read it in app.config.js,
// app.json, eas.json or a package.json script: that would change the runtime
// fingerprint and strand the OTA. Turning it on = set it to true in the EAS
// environment, then ship an OTA.
export const isEarnPointsOn: boolean = resolveEarnPointsOn(process.env.EXPO_PUBLIC_EARN_POINTS);
