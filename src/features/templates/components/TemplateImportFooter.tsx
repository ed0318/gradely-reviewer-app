import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { color, space } from '@/theme/theme';

type Props = { label: string; isDisabled: boolean; isBusy: boolean; error: string | null; limitNote?: string | null; onImport: () => void };

/** The Import button, fixed at the bottom with the topic-limit line and a failed write's message above it. */
export function TemplateImportFooter({ label, isDisabled, isBusy, error, limitNote = null, onImport }: Props) {
  return (
    <View style={styles.root}>
      {limitNote && <InfoNote icon="info" text={limitNote} style={styles.error} />}
      {error && <InfoNote tone="danger" icon="error" text={error} style={styles.error} />}
      <Button label={label} onPress={onImport} isDisabled={isDisabled} isBusy={isBusy} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom, backgroundColor: color.canvas, borderTopWidth: 1, borderColor: color.line },
  error: { marginBottom: 10 },
});
