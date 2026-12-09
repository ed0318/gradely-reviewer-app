import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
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
  const action = upNext.status === 'in_progress' ? 'Continue' : 'Start';
  const open = () => router.push({ pathname: '/exam/[id]/take', params: { id: upNext.attemptId } });
  return (
    <Pressable
      onPress={open}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.root, PRESS_CLIP, SEASON_ART && styles.rootBesideCorner, IOS && pressed && IOS_DIM, style]}
      accessibilityRole="button" accessibilityLabel={`${WHEN[upNext.status](upNext)}: ${upNext.examName}, ${upNext.itemCount} items. ${action}`}
    >
      <SeasonCorner />
      <Icon name="event" size={18} color={color.clay} />
      <View style={styles.words}>
        <Text style={styles.eyebrow}>{WHEN[upNext.status](upNext)}</Text>
        <Text style={styles.title} numberOfLines={1}>
          {upNext.examName} · {upNext.itemCount} items
        </Text>
      </View>
      <View style={styles.button}>
        <Text style={styles.buttonLabel}>{action}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingHorizontal: 16, borderRadius: radius.card, backgroundColor: color.clayTint },
  // The season's corner hangs over the card's top right; the row moves left of it.
  rootBesideCorner: { paddingRight: CORNER_KEEPOUT.right },
  words: { flex: 1, gap: 2 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.clay },
  title: { fontFamily: font.rowTitle, fontSize: 14, color: color.ink },
  button: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.field, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 14.5, color: color.onPrimary },
});
