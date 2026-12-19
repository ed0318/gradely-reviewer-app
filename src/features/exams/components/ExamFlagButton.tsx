import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { scaled } from '@/layout/tabletScale';
import { color } from '@/theme/theme';

/**
 * The flag in the exam header. Off, it is the outline in the header's quiet ink; on, it is the filled flag in its full
 * ink, so the state is a shape and not only a colour (the season's red fails on most headers). Drawn here, not in the
 * shared `Icon`, which stays as gradely-app has it.
 */
export function ExamFlagButton({ isFlagged, onPress }: { isFlagged: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.button}
      accessibilityRole="button"
      accessibilityLabel={isFlagged ? 'Remove the flag from this question' : 'Flag this question'}
      accessibilityState={{ selected: isFlagged }}
    >
      {/* Hidden from screen readers like every `Icon`: the button's label says it. */}
      <MaterialCommunityIcons
        name={isFlagged ? 'flag' : 'flag-outline'}
        size={scaled(22)}
        color={isFlagged ? color.headerInk : color.headerInkMuted}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
