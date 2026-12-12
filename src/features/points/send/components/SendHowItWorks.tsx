import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { color, font } from '@/theme/theme';
import { isEarnPointsOn } from '../../earnPointsSwitch';
import { SEND_HOW_REFUND_RULE } from '../../refundWords';
import { describeUnsendableRule } from '../sendWords';

function listRules(): string[] {
  return [
    'Only points you buy can be sent.',
    describeUnsendableRule(),
    'Exams use those points first, so you keep more to send.',
    SEND_HOW_REFUND_RULE,
  ];
}

/** "How sending works": the four rules, and the way to the longer reason. */
export function SendHowItWorks({ onOpenWhy }: { onOpenWhy: () => void }) {
  return (
    <Card style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        How sending works
      </Text>
      <View style={styles.rules}>
        {listRules().map((rule) => (
          <Text key={rule} style={styles.rule}>
            {'•  '}
            {rule}
          </Text>
        ))}
      </View>
      {isEarnPointsOn && (
        <Pressable onPress={onOpenWhy} accessibilityRole="button" hitSlop={6} style={styles.link}>
          <Text style={styles.linkText}>Why ad points stay with you</Text>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 8 },
  title: { fontFamily: font.eyebrow, fontSize: 12, letterSpacing: 0.7, color: color.inkMuted, textTransform: 'uppercase' },
  rules: { gap: 4 },
  rule: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.ink },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontFamily: font.rowTitle, fontSize: 13.5, color: color.primary, textDecorationLine: 'underline' },
});
