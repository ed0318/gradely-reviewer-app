import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { SeasonCorner, CORNER_KEEPOUT } from '@/components/season/SeasonCorner';
import { SEASON_ART } from '@/theme/seasonArt';
import { color, font, radius } from '@/theme/theme';
import type { StatusCardText } from '../examDetailText';

/** The exam is begun, ready or scheduled: a clay-tinted card, like Home's Up next, saying why the button below says what it does. It is not a button. */
export function ExamStateCard({ text }: { text: StatusCardText }) {
  return (
    <View style={[styles.root, SEASON_ART && styles.rootBesideCorner]} accessible accessibilityLabel={[text.eyebrow, text.main, text.sub].filter(Boolean).join('. ')}>
      <SeasonCorner />
      <Icon name="event" size={18} color={color.clay} />
      <View style={styles.words}>
        <Text style={styles.eyebrow}>{text.eyebrow}</Text>
        <Text style={styles.main}>{text.main}</Text>
        {text.sub !== null && <Text style={styles.sub}>{text.sub}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingHorizontal: 16, borderRadius: radius.card, backgroundColor: color.clayTint },
  rootBesideCorner: { paddingRight: CORNER_KEEPOUT.right },
  words: { flex: 1, gap: 2 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.clay },
  main: { fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  sub: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted },
});
