import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme/theme';
import { SEASON_ART } from '@/theme/seasonArt';
import { Button } from './Button';
import { Icon, IconName } from './Icon';
import { AnnouncedNote } from './AnnouncedNote';
import { SeasonSpot } from './season/SeasonSpot';

/** A second line under the message, e.g. "Still no connection" after a Try again that found none. */
export type PanelNote = { text: string; icon?: IconName };

type Props = {
  icon: IconName;
  title: string;
  subtitle: string;
  actionLabel: string;
  onAction: () => void;
  /** The action is running: the button shows a spinner and cannot be pressed again. */
  isActionBusy?: boolean;
  note?: PanelNote | null;
};

/**
 * A full-screen message with its button directly under it: the picture, the
 * words, an optional note and the action are one group, centred on the screen.
 *
 * Reviewer's own, not gradely-app's `EmptyState`: that one fills the height of
 * its parent (`flex: 1`), so a button placed after it is pushed to the bottom
 * edge, away from the words it belongs to.
 */
export function EmptyStateWithAction({ icon, title, subtitle, actionLabel, onAction, isActionBusy = false, note = null }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.message}>
        {SEASON_ART ? (
          <SeasonSpot />
        ) : (
          <View style={styles.iconWrap}>
            <Icon name={icon} size={26} color={color.primary} />
          </View>
        )}
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      {/* Always mounted, so a screen reader reads the note when it appears. */}
      <View accessibilityLiveRegion="polite" style={styles.noteSlot}>
        {note && <AnnouncedNote icon={note.icon ?? 'wifi'} text={note.text} />}
      </View>
      <Button label={actionLabel} variant="outline" onPress={onAction} isBusy={isActionBusy} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.gutter + 16, gap: 16 },
  message: { alignItems: 'center', gap: 8 },
  iconWrap: { width: 56, height: 56, borderRadius: 999, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  title: { fontFamily: font.title, fontSize: 20, color: color.ink, textAlign: 'center' },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
  noteSlot: { alignSelf: 'stretch' },
  action: { alignSelf: 'center', minWidth: 160 },
});
