import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { BarAction } from '@/components/BackBar';
import { EXPORT_MENU } from '@/features/questionImport/exportMessages';
import { color, radius } from '@/theme/theme';

type Props = {
  /** Goes on the wrapper, so the menu can measure where to drop from. */
  anchorRef: React.RefObject<View | null>;
  /** The export file is being made: the ⋮ gives way to a spinner and taps do nothing. */
  isExporting: boolean;
  onPress: () => void;
};

/**
 * The ⋮ on the topic's back bar. While the export file is made it becomes a spinner of the same size
 * and look: the menu has closed by then, so the work shows here, where the student last tapped.
 */
export function TopicMenuButton({ anchorRef, isExporting, onPress }: Props) {
  return (
    <View ref={anchorRef} collapsable={false}>
      {isExporting ? (
        <View style={styles.round} accessible accessibilityLabel={EXPORT_MENU.busyLabel} accessibilityState={{ busy: true }}>
          <ActivityIndicator size="small" color={color.ink} />
        </View>
      ) : (
        <BarAction icon="moreVertical" accessibilityLabel="Topic options" onPress={onPress} />
      )}
    </View>
  );
}

// BarAction's round: 40 pt, the surface fill and its hairline.
const styles = StyleSheet.create({
  round: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
});
