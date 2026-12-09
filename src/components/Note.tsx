import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { color, font, radius } from '@/theme/theme';
import { Icon, type IconName } from './Icon';

type NoteAction = { label: string; onPress: () => void; quiet?: boolean; /** When the visible word alone is not enough to say what it does. */ accessibilityLabel?: string };

const TONES = {
  neutral: { bg: color.primaryTint, fg: color.primary },
  warn: { bg: color.clayTint, fg: color.clay },
  danger: { bg: color.rustTint, fg: color.dangerInk },
} as const;

export type NoteTone = keyof typeof TONES;

/**
 * gradely-app's one-line notice (the `Note` inside its UpdateNote): a tinted box, no border, an 18 pt icon, 12.5
 * text, and its actions as text links at the bottom right.
 */
export function Note({ text, icon, tone, actions = [], style }: { text: string; icon: IconName; tone: NoteTone; actions?: NoteAction[]; style?: ViewStyle }) {
  const { bg, fg } = TONES[tone];
  return (
    <View style={[styles.row, { backgroundColor: bg }, style]}>
      <Icon name={icon} size={18} color={fg} />
      <View style={styles.body}>
        <Text style={[styles.text, { color: fg }]}>{text}</Text>
        {actions.length > 0 && (
          <View style={styles.actions}>
            {actions.map((action) => (
              <Pressable key={action.label} accessibilityRole="button" accessibilityLabel={action.accessibilityLabel} hitSlop={8} onPress={action.onPress}>
                <Text style={[styles.action, { color: fg }, action.quiet && styles.actionQuiet]}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, borderRadius: radius.card, padding: 14, paddingHorizontal: 16 },
  body: { flex: 1, gap: 8 },
  text: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 19 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20 },
  action: { fontFamily: font.eyebrow, fontSize: 13 },
  actionQuiet: { opacity: 0.7 },
});
