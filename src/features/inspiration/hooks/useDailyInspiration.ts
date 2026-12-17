import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { logAction } from '@/devLog/actionLog';
import { readPreferences, updatePreferences } from '@/features/preferences/preferenceFiles';
import { applySavedPreferences } from '@/features/preferences/preferenceQueries';
import { getTour } from '@/features/tour/store';
import { toManilaDay } from '@/features/study/studyCalendar';
import { serverNow } from '@/lib/serverClock';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { INSPIRATION_ENTRIES } from '../inspirationContent';
import type { InspirationEntry, InspirationOpen } from '../inspirationTypes';
import { pickInspiration } from '../pickInspiration';
import { rememberInspiration } from '../rememberInspiration';
import { consumeSetupJustFinished } from '../setupFinishedSignal';
import { shouldShowInspiration } from '../shouldShowInspiration';

/** The first host of a launch is the cold launch; a host mounted later (after a sign-out and sign-in) is a sign-in. */
let hasHostMounted = false;

/**
 * Decides, at each open of the app, whether to show a card, and picks it. An open is the host mounting (the
 * signed-in app appearing: a cold launch or a sign-in) and a return from the background (`shouldShowInspiration`
 * ignores one under 30 minutes). The decision reads the saved preferences fresh and the server clock, and a
 * shown card is remembered before it is drawn, so a kill right after never shows it twice.
 */
export function useDailyInspiration() {
  const isMountedRef = useIsMountedRef();
  const [card, setCard] = useState<InspirationEntry | null>(null);
  const isShowingRef = useRef(false);
  const isDecidingRef = useRef(false);

  /** The quote for this open, or null for none. Whatever goes wrong, the app opens as it always did: a card is a nicety. */
  const decide = useCallback(async (open: InspirationOpen): Promise<InspirationEntry | null> => {
    if (isShowingRef.current || isDecidingRef.current) return null;
    isDecidingRef.current = true;
    try {
      const prefs = (await readPreferences()).inspiration;
      const now = serverNow();
      if (!shouldShowInspiration(prefs, open, now, getTour().running)) return null;
      const today = toManilaDay(now);
      const entry = pickInspiration(INSPIRATION_ENTRIES, prefs, today, Math.random);
      applySavedPreferences(await updatePreferences((current) => ({ ...current, inspiration: rememberInspiration(current.inspiration, entry.id, today, INSPIRATION_ENTRIES) })));
      logAction('Inspiration › Shown');
      return entry;
    } catch (error) {
      console.warn('[reviewer] daily inspiration not shown', error);
      return null;
    } finally {
      isDecidingRef.current = false;
    }
  }, []);

  const present = useCallback(
    (open: InspirationOpen) => {
      void decide(open).then((next) => {
        if (!next || !isMountedRef.current) return;
        isShowingRef.current = true;
        setCard(next);
      });
    },
    [decide, isMountedRef],
  );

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

  const dismiss = useCallback(() => {
    isShowingRef.current = false;
    setCard(null);
  }, []);

  const openSettings = useCallback(() => {
    dismiss();
    router.push('/settings');
  }, [dismiss]);

  return { card, dismiss, openSettings };
}
