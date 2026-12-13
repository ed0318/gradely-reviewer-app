import { Platform } from 'react-native';
import { requestResult } from './client';

/** Why the server says an ad cannot be watched right now. Null when one can. */
export type AdStatusReason = 'ads_disabled' | 'window_cap' | (string & {});

/** The store the server is asked about: ads can be on for one and off for the other. */
export type AdPlatform = 'android' | 'ios';

/** The platform this phone sends with every ad call. */
export function getAdPlatform(): AdPlatform {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

/**
 * The ad bonus: watch `adsRequired` ads in any `periodHours` for `bonusUnits`.
 * `adsCounted` is how many of the ads in the last `periodHours` count now, so it can go down as old ads age out.
 */
export type AdBonus = {
  adsRequired: number;
  bonusUnits: number;
  periodHours: number;
  adsCounted: number;
};

/** Earn points: what the server allows. Points are integer units (1 point = 4 units). */
export type AdStatus = {
  /** False when ads are switched off (for this platform, or altogether). */
  enabled: boolean;
  reason: AdStatusReason | null;
  unitsPerAd: number;
  /** Ads allowed in any `windowHours` (a rolling window, on the server's clock). */
  adsPerWindow: number;
  windowHours: number;
  adsLeft: number;
  /** When the oldest counted ad frees a slot (ISO, UTC). Null when no ad is counted, so nothing is waiting. */
  nextSlotAt: string | null;
  canWatch: boolean;
  balanceUnits: number;
  sendableUnits: number;
  /** Null when the bonus is switched off. */
  bonus: AdBonus | null;
};

type AdBonusPayload = {
  ads_required: number;
  bonus_units: number;
  /** Missing or not a number: the app treats the bonus as off rather than guess a period. */
  period_hours?: number;
  ads_counted: number;
};

type AdStatusPayload = {
  enabled: boolean;
  reason: AdStatusReason | null;
  units_per_ad: number;
  ads_per_window: number;
  window_hours: number;
  ads_left: number;
  next_slot_at?: string | null;
  can_watch: boolean;
  balance_units: number;
  sendable_units: number;
  bonus?: AdBonusPayload | null;
};

function toAdBonus(payload: AdBonusPayload | null | undefined): AdBonus | null {
  if (!payload || typeof payload.period_hours !== 'number') return null;
  return {
    adsRequired: payload.ads_required,
    bonusUnits: payload.bonus_units,
    periodHours: payload.period_hours,
    adsCounted: payload.ads_counted,
  };
}

/** The ad status and the balance, read together. */
export async function fetchAdStatus(signal?: AbortSignal): Promise<AdStatus> {
  const payload = await requestResult<AdStatusPayload>('/points/ads/status', { query: { platform: getAdPlatform() }, signal });
  return {
    enabled: payload.enabled,
    reason: payload.reason ?? null,
    unitsPerAd: payload.units_per_ad,
    adsPerWindow: payload.ads_per_window,
    windowHours: payload.window_hours,
    adsLeft: payload.ads_left,
    nextSlotAt: payload.next_slot_at ?? null,
    canWatch: payload.can_watch,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
    bonus: toAdBonus(payload.bonus),
  };
}

/** A one-time token for one ad. The ad network hands it back to the server when the ad is watched. */
export type AdToken = {
  token: string;
  expiresAt: string;
  /** Ads left before this one. */
  adsLeft: number;
  nextSlotAt: string | null;
};

type AdTokenPayload = { token: string; expires_at: string; ads_left: number; next_slot_at?: string | null };

/**
 * Asks for a token before an ad is requested. Throws `ApiError` `ads_disabled`
 * (403), `window_cap` (429; read the status again for the next-slot time) or
 * `too_many_requests` (429), and `OfflineError` with no answer.
 */
export async function issueAdToken(signal?: AbortSignal): Promise<AdToken> {
  const payload = await requestResult<AdTokenPayload>('/points/ads/tokens', { method: 'POST', body: { platform: getAdPlatform() }, signal });
  return { token: payload.token, expiresAt: payload.expires_at, adsLeft: payload.ads_left, nextSlotAt: payload.next_slot_at ?? null };
}
