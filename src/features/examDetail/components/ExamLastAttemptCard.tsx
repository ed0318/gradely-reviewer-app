import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font } from '@/theme/theme';
import type { StatusCardText } from '../examDetailText';

type Props = { text: StatusCardText; onOpen: () => void };

/** The latest attempt is finished: its score, and the whole card opens that attempt's results ("Review"). */
export function ExamLastAttemptCard({ text, onOpen }: Props) {
  return (
    <Card>
      <Pressable
        onPress={onOpen}
        android_ripple={RIPPLE}
        accessibilityRole="button"
        accessibilityLabel={text.accessibilityLabel}
        style={({ pressed }) => [styles.root, PRESS_CLIP, IOS && pressed && IOS_DIM]}
      >
        <View style={styles.words}>
          <Text style={styles.eyebrow}>{text.eyebrow}</Text>
          <Text style={styles.main}>{text.main}</Text>
          {text.sub !== null && <Text style={styles.sub}>{text.sub}</Text>}
        </View>
        <Text style={styles.action}>Review</Text>
        <Icon name="chevronRight" size={19} color={color.chevron} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 76, paddingHorizontal: 18, paddingVertical: 12 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  main: { fontFamily: font.monoStrong, fontSize: 20, color: color.ink },
  sub: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted },
  action: { fontFamily: font.ui, fontSize: 12.5, color: color.primary },
});
