import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, font, radius, space } from '@/theme/theme';

type Props = { email: string; reference: string; onDone: () => void };

/** gradely-app's "Thank you": a tick, who will answer, the reference to quote, and the way back to Settings. */
export function FeedbackSent({ email, reference, onDone }: Props) {
  return (
    <>
      <View style={styles.body}>
        <View style={styles.tick}>
          <Icon name="check" size={34} color={color.primary} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          Thank you
        </Text>
        <Text style={styles.text}>
          Your message reached the Reviewer team. If it needs an answer, we will write to <Text style={styles.email}>{email}</Text>.
        </Text>
        <View style={styles.reference}>
          <Text style={styles.referenceText} maxFontSizeMultiplier={1.4}>
            Reference {reference}
          </Text>
        </View>
      </View>
      <View style={styles.footer}>
        <Button label="Back to Settings" onPress={onDone} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  tick: { width: 72, height: 72, borderRadius: 999, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.title, fontSize: 28, letterSpacing: -0.5, color: color.ink, marginTop: 22, marginBottom: 8 },
  text: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted, textAlign: 'center' },
  email: { fontFamily: font.eyebrow, color: color.ink },
  reference: { marginTop: 22, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: color.line, borderRadius: radius.field, backgroundColor: color.surface },
  referenceText: { fontFamily: font.mono, fontSize: 12, color: color.inkMuted },
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
});
