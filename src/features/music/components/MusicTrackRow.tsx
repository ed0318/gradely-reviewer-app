import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import type { PreviewPhase } from '../hooks/useTrackPreview';
import { describePreviewLabel } from '../musicWording';
import { MusicTrackSwitch } from './MusicTrackSwitch';

type Props = {
  /** Passed back to `onToggle` and `onRemove`, so the screen can give every row the same two functions and the row can stay memoised. */
  trackId: string;
  title: string;
  subtitle: string;
  /** The subtitle is the "Cannot play" mark: drawn in rust, and the words carry it too. */
  isProblem: boolean;
  isOn: boolean;
  onToggle: (trackId: string, isOn: boolean) => void;
  /** Play or Stop the preview of this track, whether or not its switch is on. */
  onPreview: (trackId: string) => void;
  previewPhase: PreviewPhase;
  /** Left out for a built-in track, which cannot be removed. */
  onRemove?: (trackId: string) => void;
};

/**
 * One track: a switch row like `SettingsSwitchRow` (the whole left part toggles), its small drawn switch first where the icon would be, and beside it, a sibling, the same
 * round rust delete button as `DeviceBackupRow`. Two siblings, because a button nested in the switch could not be reached by a screen reader.
 */
export const MusicTrackRow = React.memo(function MusicTrackRow({ trackId, title, subtitle, isProblem, isOn, onToggle, onPreview, previewPhase, onRemove }: Props) {
  const isPreviewing = previewPhase !== 'idle';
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
        <MusicTrackSwitch isOn={isOn} />
        <View style={styles.words}>
          <Text style={styles.title} numberOfLines={3}>
            {title}
          </Text>
          <Text style={[styles.subtitle, isProblem && styles.problem]}>{subtitle}</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={describePreviewLabel(title, isPreviewing)}
        accessibilityState={{ selected: isPreviewing, busy: previewPhase === 'loading' }}
        style={styles.touch}
        onPress={() => onPreview(trackId)}
      >
        <View style={[styles.preview, isPreviewing && styles.previewOn]}>
          {previewPhase === 'loading' ? <ActivityIndicator size="small" color={color.onPrimary} /> : <Icon name={isPreviewing ? 'pause' : 'playArrow'} size={16} color={isPreviewing ? color.onPrimary : color.primary} />}
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${title}`} style={styles.touch} onPress={() => onRemove(trackId)}>
          <View style={styles.remove}>
            <Icon name="delete" size={15} color={color.rust} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  // The two buttons are 44 pt boxes side by side (no gap, no hitSlop, so neither steals the other's touch); the 28 pt circles inside keep the look.
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingLeft: 18, paddingRight: 10, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  problem: { color: color.rust },
  touch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // 28 pt round inside the 44 pt touch, filled while it plays or loads: the icon changes too, so the state is not told by colour alone.
  preview: { width: 28, height: 28, borderRadius: 14, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
  previewOn: { backgroundColor: color.primary },
  // The same 28 pt as Play, in its own 44 pt touch.
  remove: { width: 28, height: 28, borderRadius: 999, backgroundColor: color.rustTint, alignItems: 'center', justifyContent: 'center' },
});
