import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useNewNoticeCountQuery } from '@/features/notices/hooks';
import { describeBellBadge, describeBellLabel } from '@/features/notices/noticeWords';
import { color, font, radius } from '@/theme/theme';
import { Icon } from './Icon';
import { useOpenOnce } from './useOpenOnce';
import { HEADER_PILL_HIT_SLOP } from './touchSlop';

/**
 * The way to Notifications, between the points pill and the picture at the top
 * of every tab (gradely-app's bell, ported). The red count is what has rung since
 * the list was last opened; opening the list clears it. `9+` above nine.
 */
export function BellButton({ size = 32 }: { size?: number }) {
  const router = useRouter();
  const openOnce = useOpenOnce();
  const { data: count = 0 } = useNewNoticeCountQuery();
  return (
    <Pressable
      // One push only for a quick double tap.
      onPress={() => openOnce(() => router.push('/notifications'))}
      // Smaller than the picture beside it, with the touch area kept near 44pt.
      hitSlop={HEADER_PILL_HIT_SLOP}
      style={({ pressed }) => [styles.bell, { width: size, height: size }, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={describeBellLabel(count)}
    >
      <Icon name="bell" size={17} color={color.primary} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeLabel} maxFontSizeMultiplier={1.3}>
            {describeBellBadge(count)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: {
    flexShrink: 0,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -6,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    borderRadius: radius.pill,
    backgroundColor: color.rust,
    borderWidth: 2,
    borderColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLabel: { fontFamily: font.uiBold, fontSize: 9.5, color: color.onPrimary },
});
