import { ApiError, OfflineError } from '@/api/errors';
import type { AdStatus, AdToken } from '@/api/pointAds';
import type { AdsGateway, RewardedAdSession, Unsubscribe } from './adsGateway';

/**
 * One "Watch an ad" from the tap to the point landing, as a plain state
 * machine: no React, no SDK import, so every branch is tested. `useRewardedAd`
 * is the thin hook over it. A port of gradely-app's `rewardedAdFlow`.
 *
 * The order is the privacy order. Nothing is asked of the network before the
 * explainer has been accepted once; the server is asked for a token before
 * anything goes to Google, so a switched-off platform or a full window (the
 * server refuses the token) never reaches the SDK at all; Google's consent form
 * comes next (it shows only in the EEA and UK) and an ad is requested only when
 * it says ads may be; and the SDK starts on the first tap that gets that far,
 * never earlier.
 */

export type AdPhase =
  | 'idle'
  /** The first-time explainer has not been accepted; show it, then call `acceptExplainer`. */
  | 'needsExplainer'
  | 'loading'
  | 'showing'
  /** The ad was watched; waiting for the server to credit the point. */
  | 'confirming'
  | 'granted'
  /** Over 8 seconds without the point: "on its way", still checking. */
  | 'slow'
  | 'closedEarly'
  | 'noFill'
  | 'offline'
  /** The server's rolling cap: read the status for the next-slot time. */
  | 'capped'
  /** Google's consent form was declined or is pending (EEA and UK): no ad was requested, no points. Declining is the person's choice, not a fault. */
  | 'consentNeeded'
  | 'error';

/** Why `error` happened, or, for `idle`, `gave_up`: the wait for a point ended without it. */
export type AdFlowReason = 'no_ad_unit' | 'ads_disabled' | 'throttled' | 'server_error' | 'consent_error' | 'sdk_start' | 'ad_error' | 'ad_request' | 'gave_up';

export type AdFlowState = {
  phase: AdPhase;
  /** Units added by this ad, once `granted`. */
  unitsGained: number | null;
  /** Units of the ad bonus this ad also paid, once `granted`; null when it paid none. */
  bonusUnitsGained: number | null;
  reason: AdFlowReason | null;
};

export const IDLE: AdFlowState = { phase: 'idle', unitsGained: null, bonusUnitsGained: null, reason: null };

export type AdFlowDeps = {
  gateway: AdsGateway;
  /** Null: this build has no ad unit, and no ad can be requested. */
  adUnitId: () => string | null;
  hasAcceptedExplainer: () => Promise<boolean>;
  rememberExplainer: () => Promise<void>;
  issueToken: () => Promise<AdToken>;
  fetchStatus: () => Promise<AdStatus>;
  /** Whether the ad is for a person under 13, or one the server has not described yet: read at each tap, so a switch of account counts. */
  isUnder13: () => boolean;
  /** The balance (units) on screen before the ad, to tell a credit from the same number. Undefined: not known. */
  knownBalance: () => number | undefined;
  /** A credit landed: put the status in place of what screens hold. */
  onCredited: (status: AdStatus) => void;
  /** The server refused for a reason the screen's status may not know yet. */
  onRefused: () => void;
  /** The wait for a point ended without it: read the status again, since it may land later. */
  onGaveUp: () => void;
  /** Timers, replaceable in tests. */
  setTimer: (run: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
  now: () => number;
};

/** The ad has this long to load before it counts as "no ad ready". */
export const LOAD_TIMEOUT_MS = 10_000;
/** How often the server is asked whether the point landed. */
export const POLL_EVERY_MS = 1_500;
/** After this, the screen says the point is on its way. */
export const SLOW_AFTER_MS = 8_000;
/** Asking slows to this once it is "on its way"... */
export const SLOW_POLL_EVERY_MS = 5_000;
/** ...and stops here: the status is read once more and the button is free again; a late point shows when it lands. */
export const GIVE_UP_AFTER_MS = 60_000;

const BUSY_PHASES: readonly AdPhase[] = ['loading', 'showing', 'confirming', 'slow'];

/**
 * The ad bonus units this ad paid: the balance rose by exactly the ad's units plus the bonus. Null when the balance
 * before the ad is unknown, there is no bonus, or the rise was anything else (the balance also moves for other reasons).
 */
function readBonusPaid(status: AdStatus, balanceBefore: number | undefined): number | null {
  if (balanceBefore === undefined || !status.bonus || status.bonus.bonusUnits <= 0) return null;
  return status.balanceUnits - balanceBefore === status.unitsPerAd + status.bonus.bonusUnits ? status.bonus.bonusUnits : null;
}

export function createRewardedAdFlow(deps: AdFlowDeps) {
  let state: AdFlowState = IDLE;
  const listeners = new Set<() => void>();
  /** Bumped by every start, cancel and detach: an answer from an older run is dropped. */
  let run = 0;
  let attached = true;
  let session: RewardedAdSession | null = null;
  let unsubscribers: Unsubscribe[] = [];
  let timer: unknown = null;
  /** The ad's own screen is gone. A credit can land before then, and an ad is not destroyed while it shows. */
  let adClosed = false;

  const set = (next: Partial<AdFlowState> & Pick<AdFlowState, 'phase'>) => {
    state = { ...IDLE, ...next };
    listeners.forEach((listener) => listener());
  };

  const clearTimerNow = () => {
    if (timer !== null) deps.clearTimer(timer);
    timer = null;
  };

  /** Drops the ad and every listener on it, leaving a wait for the point running. Idempotent. */
  const releaseAd = () => {
    unsubscribers.forEach((off) => off());
    unsubscribers = [];
    const ad = session;
    session = null;
    try {
      ad?.destroy();
    } catch (error) {
      console.warn('[reviewer] could not release the ad', error);
    }
  };

  /** Everything: the ad, its listeners and any timer. Idempotent. */
  const teardown = () => {
    clearTimerNow();
    releaseAd();
  };

  const mine = (id: number) => attached && id === run;

  const fail = (id: number, next: Partial<AdFlowState> & Pick<AdFlowState, 'phase'>) => {
    if (!mine(id)) return;
    teardown();
    set(next);
  };

  /** After the ad was watched: ask until the point lands, then slower, then stop. */
  const awaitCredit = (id: number, token: AdToken, balanceBefore: number | undefined) => {
    const startedAt = deps.now();
    set({ phase: 'confirming' });

    const poll = async () => {
      timer = null;
      if (!mine(id)) return;
      let status: AdStatus | null = null;
      try {
        status = await deps.fetchStatus();
      } catch {
        // A missed read is not the end: the next one asks again.
      }
      if (!mine(id)) return;

      // Points landed if the balance rose, or one fewer ad is left in the window.
      const credited = status !== null && ((balanceBefore !== undefined && status.balanceUnits > balanceBefore) || status.adsLeft < token.adsLeft);
      if (status && credited) {
        clearTimerNow();
        if (adClosed) releaseAd();
        deps.onCredited(status);
        set({ phase: 'granted', unitsGained: status.unitsPerAd, bonusUnitsGained: readBonusPaid(status, balanceBefore) });
        return;
      }

      const waited = deps.now() - startedAt;
      if (waited >= GIVE_UP_AFTER_MS) {
        if (adClosed) releaseAd();
        deps.onGaveUp();
        // Back to rest, so "Watch an ad" works again without leaving the screen.
        set({ phase: 'idle', reason: 'gave_up' });
        return;
      }
      if (waited >= SLOW_AFTER_MS && state.phase !== 'slow') set({ phase: 'slow' });
      timer = deps.setTimer(() => void poll(), waited >= SLOW_AFTER_MS ? SLOW_POLL_EVERY_MS : POLL_EVERY_MS);
    };

    timer = deps.setTimer(() => void poll(), POLL_EVERY_MS);
  };

  const start = async () => {
    const id = ++run;
    teardown();
    adClosed = false;
    set({ phase: 'loading' });

    const unit = deps.adUnitId();
    if (!unit) return fail(id, { phase: 'error', reason: 'no_ad_unit' });

    let token: AdToken;
    try {
      token = await deps.issueToken();
    } catch (error) {
      if (!mine(id)) return;
      if (error instanceof OfflineError) return fail(id, { phase: 'offline' });
      if (error instanceof ApiError && error.code === 'window_cap') {
        deps.onRefused();
        return fail(id, { phase: 'capped' });
      }
      if (error instanceof ApiError && error.code === 'ads_disabled') {
        deps.onRefused();
        return fail(id, { phase: 'error', reason: 'ads_disabled' });
      }
      return fail(id, { phase: 'error', reason: error instanceof ApiError && error.code === 'too_many_requests' ? 'throttled' : 'server_error' });
    }
    if (!mine(id)) return;

    // Google's consent form (it shows only where the law asks for it), after the token and before the SDK starts.
    try {
      const consent = await deps.gateway.gatherConsent({ isUnder13: deps.isUnder13() });
      if (!mine(id)) return;
      if (!consent.canRequestAds) return fail(id, { phase: 'consentNeeded' });
    } catch (error) {
      console.warn('[reviewer] the ad consent step failed', error);
      return fail(id, { phase: 'error', reason: 'consent_error' });
    }
    if (!mine(id)) return;

    try {
      await deps.gateway.initialize({ isUnder13: deps.isUnder13() });
    } catch (error) {
      console.warn('[reviewer] the ads SDK did not start', error);
      return fail(id, { phase: 'error', reason: 'sdk_start' });
    }
    if (!mine(id)) return;

    let earned = false;
    // Read before the ad, so a credit that lands early is still told from the balance already held.
    const balanceBefore = deps.knownBalance();
    try {
      const ad = deps.gateway.createRewardedAd(unit, { customData: token.token });
      session = ad;
      unsubscribers = [
        ad.onLoaded(() => {
          if (!mine(id)) return;
          clearTimerNow();
          set({ phase: 'showing' });
          ad.show().catch((error: unknown) => {
            console.warn('[reviewer] the ad could not be shown', error);
            fail(id, { phase: 'noFill' });
          });
        }),
        ad.onEarnedReward(() => {
          if (!mine(id) || earned) return;
          earned = true;
          awaitCredit(id, token, balanceBefore);
        }),
        ad.onClosed(() => {
          if (!mine(id)) return;
          adClosed = true;
          // Closed after the reward: the ad is let go, and the wait for the point carries on.
          if (earned) releaseAd();
          else fail(id, { phase: 'closedEarly' });
        }),
        ad.onError((adError) => {
          if (!mine(id)) return;
          fail(id, adError.noFill ? { phase: 'noFill' } : { phase: 'error', reason: 'ad_error' });
        }),
      ];
      timer = deps.setTimer(() => fail(id, { phase: 'noFill' }), LOAD_TIMEOUT_MS);
      ad.load();
    } catch (error) {
      console.warn('[reviewer] the ad could not be requested', error);
      fail(id, { phase: 'error', reason: 'ad_request' });
    }
  };

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** The tap on "Watch an ad". Does nothing while an ad is already on its way. */
    async watch() {
      if (!attached) return;
      if (BUSY_PHASES.includes(state.phase)) return;
      const id = ++run;
      let accepted = false;
      try {
        accepted = await deps.hasAcceptedExplainer();
      } catch {
        accepted = false;
      }
      if (!mine(id)) return;
      if (!accepted) return set({ phase: 'needsExplainer' });
      await start();
    },

    /** "Watch an ad" on the explainer: remembered on this phone, then the ad. */
    async acceptExplainer() {
      if (!attached || state.phase !== 'needsExplainer') return;
      try {
        await deps.rememberExplainer();
      } catch (error) {
        // Not saved: the explainer will show once more, which is harmless.
        console.warn('[reviewer] the explainer answer was not saved', error);
      }
      if (!attached || state.phase !== 'needsExplainer') return;
      await start();
    },

    /** Back, "Not now" or closing the sheet: whatever is under way stops, and nothing is left listening. */
    cancel() {
      run += 1;
      teardown();
      if (state.phase !== 'idle') set({ phase: 'idle' });
    },

    /** The screen is going away. Nothing may set state after this, until `attach`. */
    detach() {
      attached = false;
      run += 1;
      teardown();
    },

    /** The screen is back (React runs an effect again in development). */
    attach() {
      attached = true;
      state = IDLE;
    },
  };
}

export type RewardedAdFlow = ReturnType<typeof createRewardedAdFlow>;
