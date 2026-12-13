import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { SeasonHeaderBlock } from '@/components/season/SeasonHeaderBlock';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { ACTIVE_THEME } from '@/theme/seasons';
import { color, font, space } from '@/theme/theme';
import { NOTIFICATIONS_SCREEN } from '../noticeWords';

/**
 * The top of Notifications: Back, the eyebrow, and the title with Clear all at its right (gradely-app's layout,
 * on the season's header like every pushed screen). At large text Clear all drops under the title.
 */
export function NotificationsHeader({ isClearDisabled, onClear }: { isClearDisabled: boolean; onClear: () => void }) {
  const isLarge = useIsLargeText();
  return (
    <SeasonHeaderBlock>
      <BackBar label={NOTIFICATIONS_SCREEN.back} />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>{NOTIFICATIONS_SCREEN.eyebrow}</Text>
        <View style={[styles.titleRow, isLarge && styles.titleRowStacked]}>
          <Text style={[styles.title, !isLarge && styles.titleBeside]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} accessibilityRole="header">
            {NOTIFICATIONS_SCREEN.title}
          </Text>
          <Pressable
            onPress={onClear}
            disabled={isClearDisabled}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityState={{ disabled: isClearDisabled }}
            style={({ pressed }) => [styles.clearTouch, pressed && { opacity: 0.6 }]}
          >
            <Text style={[styles.clear, isClearDisabled && styles.clearOff]} maxFontSizeMultiplier={2}>
              {NOTIFICATIONS_SCREEN.clear}
            </Text>
          </Pressable>
        </View>
      </View>
    </SeasonHeaderBlock>
  );
}

// Rust on the classic white header; a seasonal header is dark, where its own ink reads.
const CLEAR_INK = ACTIVE_THEME === 'classic' ? color.rust : color.headerInk;

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.headerInkMuted },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 6 },
  titleRowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  title: { fontFamily: font.title, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: color.headerInk },
  titleBeside: { flex: 1, minWidth: 0 },
  clearTouch: { minHeight: 36, justifyContent: 'flex-end' },
  clear: { fontFamily: font.eyebrow, fontSize: 13.5, color: CLEAR_INK, paddingBottom: 6 },
  clearOff: { opacity: 0.45 },
});
