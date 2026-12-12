import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { SeasonCorner, CORNER_KEEPOUT } from '@/components/season/SeasonCorner';
import type { UpNextAttempt } from '@/db/repositories/attempts';
import { SEASON_ART } from '@/theme/seasonArt';
import { color, font, radius } from '@/theme/theme';
import { formatScheduledAt } from '../formatExam';

const WHEN: Record<UpNextAttempt['status'], (upNext: UpNextAttempt) => string> = {
  in_progress: () => 'IN PROGRESS',
  ready: () => 'READY TO START',
  scheduled: (upNext) => `UP NEXT · ${formatScheduledAt(upNext.scheduledAt).toUpperCase()}`,
};

/** "UP NEXT · Wed, Nov 26 · 7:00 PM — Numerical drill #5 · 30 items" with Start (Continue for one begun). */
export function UpNextCard({ upNext, style }: { upNext: UpNextAttempt; style?: ViewStyle }) {
  const isLargeText = useIsLargeText();
  const action = upNext.status === 'in_progress' ? 'Continue' : 'Start';
  const open = () => router.push({ pathname: '/exam/[id]/take', params: { id: upNext.attemptId } });
  const lead = (
    <>
      <Icon name="event" size={18} color={color.clay} />
      <View style={styles.words}>
        <Text style={styles.eyebrow} numberOfLines={isLargeText ? 3 : undefined}>
          {WHEN[upNext.status](upNext)}
        </Text>
        <Text style={styles.title} numberOfLines={isLargeText ? 3 : 1}>
          {upNext.examName} · {upNext.itemCount} items
        </Text>
      </View>
    </>
  );
  return (
    <Pressable
      onPress={open}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.root, isLargeText && styles.rootStacked, PRESS_CLIP, SEASON_ART && styles.rootBesideCorner, IOS && pressed && IOS_DIM, style]}
      accessibilityRole="button" accessibilityLabel={`${WHEN[upNext.status](upNext)}: ${upNext.examName}, ${upNext.itemCount} items. ${action}`}
    >
      <SeasonCorner />
      {/* At large text the icon and words sit on top and the button takes the line under them, as wide as the card:
          beside them the words had about 40pt and the eyebrow broke a letter to a line. At ordinary sizes all three
          are one row, as in gradely-app. */}
      {isLargeText ? <View style={styles.head}>{lead}</View> : lead}
      <View style={[styles.button, isLargeText && styles.buttonFull]}>
        <Text style={styles.buttonLabel} numberOfLines={1} maxFontSizeMultiplier={2}>
          {action}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingHorizontal: 16, borderRadius: radius.card, backgroundColor: color.clayTint },
  // The season's corner hangs over the card's top right; the row moves left of it.
  rootStacked: { flexDirection: 'column', alignItems: 'stretch' },
  rootBesideCorner: { paddingRight: CORNER_KEEPOUT.right },
  // The icon and words as a row of their own at large text.
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.clay },
  title: { fontFamily: font.rowTitle, fontSize: 14, color: color.ink },
  button: { flexShrink: 0, minHeight: 44, paddingHorizontal: 16, borderRadius: radius.field, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  buttonFull: { alignSelf: 'stretch' },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 14.5, color: color.onPrimary },
});
