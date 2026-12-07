import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import type { PagingSummary } from '../paging';

function PagerButton({ label, direction, isDisabled, onPress }: { label: string; direction: 'previous' | 'next'; isDisabled: boolean; onPress: () => void }) {
  const tone = isDisabled ? color.chevron : color.primary;
  const icon = <Icon name={direction === 'previous' ? 'chevronLeft' : 'chevronRight'} size={18} color={tone} />;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={8}
      android_ripple={isDisabled ? undefined : RIPPLE}
      style={({ pressed }) => [styles.button, !isDisabled && styles.buttonOn, IOS && pressed && IOS_DIM]}
      accessibilityRole="button"
      accessibilityLabel={`${label} page`}
      accessibilityState={{ disabled: isDisabled }}
    >
      {direction === 'previous' && icon}
      <Text style={[styles.buttonLabel, { color: tone }]}>{label}</Text>
      {direction === 'next' && icon}
    </Pressable>
  );
}

/**
 * "Prev   Page 1 of 3 · 1–10 of 23   Next". On a pushed screen (no tab bar under it) pass the
 * bottom safe-area inset in `style`, so the buttons sit above the home indicator.
 */
export function AttemptsPager({ paging, onPrevious, onNext, style }: { paging: PagingSummary; onPrevious: () => void; onNext: () => void; style?: ViewStyle }) {
  return (
    <View style={[styles.root, style]}>
      <PagerButton label="Prev" direction="previous" isDisabled={!paging.hasPrevious} onPress={onPrevious} />
      <Text style={styles.status} accessibilityRole="summary" accessibilityLiveRegion="polite">
        Page <Text style={styles.pageNumber}>{paging.pageIndex + 1}</Text> of {paging.pageCount} · {paging.rangeText}
      </Text>
      <PagerButton label="Next" direction="next" isDisabled={!paging.hasNext} onPress={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.paper },
  button: { ...PRESS_CLIP, minHeight: 48, minWidth: 96, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 14, borderRadius: radius.field, borderWidth: 1, borderColor: 'transparent' },
  buttonOn: { borderColor: color.line, backgroundColor: color.surface },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 14 },
  status: { flexShrink: 1, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  pageNumber: { fontFamily: font.monoStrong, color: color.ink },
});
