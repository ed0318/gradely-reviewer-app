import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { color, font } from '@/theme/theme';

type Props = { reviewCount: number; totalCount: number; showAll: boolean; onToggle: () => void };

/** "TO REVIEW" with its count, and "See all 30" beside it, which flips to "Only to review". An Eyebrow, as gradely-app heads its sections. */
export function ReviewListHeading({ reviewCount, totalCount, showAll, onToggle }: Props) {
  const toggle =
    totalCount > 0 ? (
      <Pressable onPress={onToggle} hitSlop={14} accessibilityRole="button">
        <Text style={styles.toggleLabel}>{showAll ? 'Only to review' : `See all ${totalCount}`}</Text>
      </Pressable>
    ) : null;
  return <Eyebrow label={showAll ? 'ALL QUESTIONS' : reviewCount === 0 ? 'NOTHING TO REVIEW' : 'TO REVIEW'} count={showAll ? totalCount : reviewCount} trailing={toggle} />;
}

const styles = StyleSheet.create({
  toggleLabel: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
});
