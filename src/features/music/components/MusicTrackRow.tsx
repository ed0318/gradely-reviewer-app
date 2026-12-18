import React from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';

type Props = {
  /** Passed back to `onToggle` and `onRemove`, so the screen can give every row the same two functions and the row can stay memoised. */
  trackId: string;
  title: string;
  subtitle: string;
  /** The subtitle is the "Cannot play" mark: drawn in rust, and the words carry it too. */
  isProblem: boolean;
  icon: 'musicNote' | 'link';
  isOn: boolean;
  onToggle: (trackId: string, isOn: boolean) => void;
  /** Left out for a built-in track, which cannot be removed. */
  onRemove?: (trackId: string) => void;
};

/**
 * One track: the same switch row as `SettingsSwitchRow` (the whole left part toggles), and beside it, a sibling, the same
 * round rust delete button as `DeviceBackupRow`. Two siblings, because a button nested in the switch could not be reached by a screen reader.
 */
export const MusicTrackRow = React.memo(function MusicTrackRow({ trackId, title, subtitle, isProblem, icon, isOn, onToggle, onRemove }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onToggle(trackId, !isOn)}
        accessibilityRole="switch"
        accessibilityState={{ checked: isOn }}
        accessibilityLabel={`${title}, ${subtitle}`}
        android_ripple={{ color: color.ripple }}
        style={({ pressed }) => [styles.toggle, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Icon name={icon} size={19} color={color.inkMuted} />
        <View style={styles.words}>
          <Text style={styles.title} numberOfLines={3}>
            {title}
          </Text>
          <Text style={[styles.subtitle, isProblem && styles.problem]}>{subtitle}</Text>
        </View>
        <Switch value={isOn} onValueChange={(next) => onToggle(trackId, next)} trackColor={{ true: color.primary, false: color.line }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      </Pressable>
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${title}`} hitSlop={5} style={styles.remove} onPress={() => onRemove(trackId)}>
          <Icon name="delete" size={17} color={color.rust} />
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: 18, paddingRight: 10, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  problem: { color: color.rust },
  remove: { width: 34, height: 34, borderRadius: 999, backgroundColor: color.rustTint, alignItems: 'center', justifyContent: 'center' },
});
