import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { color, font } from '@/theme/theme';

type Props = { label: string; help?: string; error: string | null; children: React.ReactNode };

/** A field with its label above (never only a placeholder), a line of help, and its error below. */
export function SendField({ label, help, error, children }: Props) {
  return (
    <View style={styles.root}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      {children}
      {help && !error ? <Text style={styles.help}>{help}</Text> : null}
      <FormMessage text={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  help: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 18, color: color.inkMuted },
});
