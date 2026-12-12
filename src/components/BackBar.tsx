import React, { useContext } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { TourTarget } from '@/features/tour/TourTarget';
import { color, font, radius } from '@/theme/theme';
import { ACTIVE_THEME } from '@/theme/seasons';
import { InSeasonHeaderContext } from './season/InSeasonHeaderContext';
import { SeasonHeaderBackdrop } from './season/SeasonHeaderBackdrop';
import { SEASON_BAND_HEIGHT, useSeasonBandShown } from './season/SeasonBand';
import { useHeaderStatusBar } from './season/useHeaderStatusBar';
import { Icon, IconName } from './Icon';
import { BACK_HIT_SLOP, BAR_ACTION_HIT_SLOP } from './touchSlop';

/**
 * The bar every pushed screen opens with: a back control on the left and an
 * optional action on the right.
 *
 * Both controls are drawn as surfaces rather than bare glyphs — a loose chevron
 * and a loose trio of dots read as decoration at a glance, and at 20px with
 * muted ink they were easy to miss entirely. Each is 40pt tall with hitSlop on
 * top, comfortably past the 44pt/48dp minimum touch target on both platforms.
 *
 * In a seasonal build the bar is the season's header: the band across an 88pt
 * block in the header colours. A screen that draws a title block under it wraps
 * the two in a `SeasonHeaderBlock`, and then the bar is only the row. The classic
 * book is drawn as it always was.
 */
export function BackBar({
  label,
  trailing,
  onPress,
  chevron = true,
  isDisabled = false,
}: {
  label: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  /**
   * Off for a control that sits where Back sits but does not go back — setup's
   * first step, where the only way out is cancelling it. A chevron there
   * promises one step back and delivers a sign-out.
   */
  chevron?: boolean;
  /** The control is dimmed and does nothing: a send in flight cannot be left. */
  isDisabled?: boolean;
}) {
  // Deep links can land on a screen with nothing beneath it, so fall back to the tabs.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const insideBlock = useContext(InSeasonHeaderContext);
  const themed = ACTIVE_THEME !== 'classic';
  const bandShown = useSeasonBandShown();
  const ownBlock = themed && !insideBlock;
  useHeaderStatusBar(ownBlock);
  return (
    <View style={[styles.row, ownBlock && styles.rowOwnBlock, ownBlock && bandShown && styles.rowBanded]}>
      {ownBlock && <SeasonHeaderBackdrop />}
      <TourTarget id="nav.back" style={styles.backTarget} hitSlop={BACK_HIT_SLOP}>
        <Pressable
          android_ripple={{ color: color.ripple }}
          style={({ pressed }) => [styles.back, !chevron && styles.backPlain, pressed && IOS && styles.backPressed, isDisabled && styles.backDisabled]}
          onPress={onPress ?? goBack}
          disabled={isDisabled}
          hitSlop={BACK_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={!chevron || label.toLowerCase() === 'back' ? label : `Back to ${label}`}
          accessibilityState={{ disabled: isDisabled }}
        >
          {chevron && <Icon name="chevronLeft" size={22} color={themed ? color.headerInk : color.primary} />}
          <Text style={[styles.label, themed && styles.labelOnHeader]} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      </TourTarget>
      <View style={{ flex: 1 }} />
      {trailing}
    </View>
  );
}

/**
 * The right-hand control on a BackBar. Takes an icon or a short word, and gives
 * either one the same tappable surface so it is obvious it can be pressed.
 */
export function BarAction({
  icon,
  label,
  onPress,
  tone = 'ink',
  accessibilityLabel,
  isDisabled = false,
}: {
  icon?: IconName;
  label?: string;
  onPress?: () => void;
  tone?: 'ink' | 'primary';
  accessibilityLabel?: string;
  /** Not available right now: dimmed, announced as disabled, and a press does nothing. */
  isDisabled?: boolean;
}) {
  const tint = tone === 'primary' ? color.primary : color.ink;
  return (
    <Pressable
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [icon ? styles.actionRound : styles.actionPill, pressed && IOS && styles.actionPressed, isDisabled && styles.backDisabled]}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityState={{ disabled: isDisabled }}
      hitSlop={BAR_ACTION_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon ? (
        <Icon name={icon} size={20} color={tint} />
      ) : (
        <Text style={[styles.actionLabel, { color: tint }]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const CONTROL = 40;
// Android answers a press with Material's ripple, iOS by dimming.
const IOS = Platform.OS === 'ios';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8 },
  // Wraps Back for the tour; shrinks as Back does, so a long label still gives way to the action on the right.
  backTarget: { flexShrink: 1 },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 1,
    // minHeight, not height: at the largest text size the label is taller than
    // 40pt and a fixed height clipped it.
    minHeight: CONTROL,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: radius.field,
    overflow: 'hidden',
  },
  // The bar is the band's height, with Back at its top, as the mock has it.
  rowOwnBlock: { backgroundColor: color.headerBg, alignItems: 'flex-start' },
  rowBanded: { height: SEASON_BAND_HEIGHT },
  backPlain: { paddingLeft: 12 },
  backPressed: { opacity: 0.6 },
  backDisabled: { opacity: 0.4 },
  label: { fontFamily: font.eyebrow, fontSize: 14.5, color: color.primary, flexShrink: 1 },
  labelOnHeader: { color: color.headerInk },
  actionRound: {
    width: CONTROL,
    height: CONTROL,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface, borderWidth: 1, borderColor: color.line,
    overflow: 'hidden',
  },
  actionPill: {
    minHeight: CONTROL,
    paddingHorizontal: 16,
    borderRadius: radius.field,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface, borderWidth: 1, borderColor: color.line,
    overflow: 'hidden',
  },
  actionPressed: { opacity: 0.6 },
  actionLabel: { fontFamily: font.eyebrow, fontSize: 14.5 },
});
