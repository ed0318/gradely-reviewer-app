import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { logAction } from '@/devLog/actionLog';
import { readPreferences, updatePreferences } from '@/features/preferences/preferenceFiles';
import type { InspirationPrefs } from '@/features/preferences/preferenceTypes';
import { applySavedPreferences } from '@/features/preferences/preferenceQueries';
import { getTour } from '@/features/tour/store';
import { serverNow } from '@/lib/serverClock';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { INSPIRATION_ENTRIES } from '../inspirationContent';
import type { InspirationEntry, InspirationOpen } from '../inspirationTypes';
import { pickInspiration } from '../pickInspiration';
import { rememberInspiration } from '../rememberInspiration';
import { consumeSetupJustFinished } from '../setupFinishedSignal';
import { shouldShowInspiration } from '../shouldShowInspiration';
import { onCurrentQuoteRequested } from '../currentQuoteRequest';

/** The first host of a launch is the cold launch; a host mounted later (after a sign-out and sign-in) is a sign-in. */
let hasHostMounted = false;

/**
 * Decides, at each open of the app, whether to show a card, and picks it. An open is the host mounting (the
 * signed-in app appearing: a cold launch or a sign-in) and a return from the background (`shouldShowInspiration`
 * ignores one under 30 minutes). The decision reads the saved preferences fresh and the server clock, and a
 * shown card is remembered before it is drawn, so a kill right after never shows it twice. Whether an open shows
 * is the person's choice (every open, or once a day); the quote is the same all day either way. Settings can also
 * ask for the current quote on demand, whatever the switch and the choice say.
 */
export function useDailyInspiration() {
  const isMountedRef = useIsMountedRef();
  const [card, setCard] = useState<InspirationEntry | null>(null);
  const isShowingRef = useRef(false);
  const isDecidingRef = useRef(false);
  /** The card on screen was asked for in Settings, so its Settings link only closes it. */
  const isFromSettingsRef = useRef(false);

  /** The current quote (the one first shown under 12 hours ago) or a fresh pick, remembered before it is drawn. A repeat of the current quote writes nothing (only a moved-on Manila day). */
  const pickCurrent = useCallback(async (prefs: InspirationPrefs, now: number): Promise<InspirationEntry> => {
    const entry = pickInspiration(INSPIRATION_ENTRIES, prefs, now, Math.random);
    if (rememberInspiration(prefs, entry.id, now, INSPIRATION_ENTRIES) !== prefs) {
      applySavedPreferences(await updatePreferences((current) => ({ ...current, inspiration: rememberInspiration(current.inspiration, entry.id, now, INSPIRATION_ENTRIES) })));
    }
    return entry;
  }, []);

  /** The quote for this open, or null for none. Whatever goes wrong, the app opens as it always did: a card is a nicety. */
  const decide = useCallback(
    async (open: InspirationOpen): Promise<InspirationEntry | null> => {
      if (isShowingRef.current || isDecidingRef.current) return null;
      isDecidingRef.current = true;
      try {
        const prefs = (await readPreferences()).inspiration;
        const now = serverNow();
        if (!shouldShowInspiration(prefs, open, now, getTour().running)) return null;
        const entry = await pickCurrent(prefs, now);
        logAction('Inspiration › Shown');
        return entry;
      } catch (error) {
        console.warn('[reviewer] daily inspiration not shown', error);
        return null;
      } finally {
        isDecidingRef.current = false;
      }
    },
    [pickCurrent],
  );

  /** Settings' "See the current quote": no rule applies, not even the switch. */
  const decideOnDemand = useCallback(async (): Promise<InspirationEntry | null> => {
    if (isShowingRef.current || isDecidingRef.current) return null;
    isDecidingRef.current = true;
    try {
      const entry = await pickCurrent((await readPreferences()).inspiration, serverNow());
      logAction('Inspiration › Opened from Settings');
      return entry;
    } catch (error) {
      console.warn('[reviewer] current quote not shown', error);
      return null;
    } finally {
      isDecidingRef.current = false;
    }
  }, [pickCurrent]);

  const draw = useCallback(
    (deciding: Promise<InspirationEntry | null>, isFromSettings: boolean) => {
      void deciding.then((next) => {
        if (!next || !isMountedRef.current) return;
        isShowingRef.current = true;
        isFromSettingsRef.current = isFromSettings;
        setCard(next);
      });
    },
    [isMountedRef],
  );

  const present = useCallback((open: InspirationOpen) => draw(decide(open), false), [decide, draw]);

  // The host appearing: a cold launch or a sign-in. The session in which setup just finished is skipped (the tour welcomes them).
  useEffect(() => {
    const kind = hasHostMounted ? 'sign_in' : 'cold_launch';
    hasHostMounted = true;
    if (consumeSetupJustFinished()) return;
    present({ kind, awayMs: 0 });
  }, [present]);

  // A return from the background, timed on the server clock (a changed phone clock cannot fake it).
  useEffect(() => {
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        leftAt ??= serverNow();
        return;
      }
      if (leftAt === null) return;
      const awayMs = serverNow() - leftAt;
      leftAt = null;
      present({ kind: 'resume', awayMs });
    });
    return () => subscription.remove();
  }, [present]);

  // Settings' "See the current quote".
  useEffect(() => onCurrentQuoteRequested(() => draw(decideOnDemand(), true)), [decideOnDemand, draw]);

  const dismiss = useCallback(() => {
    isShowingRef.current = false;
    setCard(null);
  }, []);

  const openSettings = useCallback(() => {
    const isAlreadyThere = isFromSettingsRef.current;
    dismiss();
    if (!isAlreadyThere) router.push('/settings');
  }, [dismiss]);

  return { card, dismiss, openSettings };
}
