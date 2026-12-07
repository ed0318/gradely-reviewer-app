import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';

const HINT = '.xlsx, .xls or .csv. Only the first sheet is read.';

/** The dashed "Choose an Excel file" card. It says "Reading the file…" while the file is being read. */
export function ChooseFileCard({ isBusy, isDisabled, onPress }: { isBusy: boolean; isDisabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={isBusy ? 'Reading the file' : 'Choose an Excel file'}
      accessibilityHint={HINT}
      accessibilityState={{ disabled: isDisabled, busy: isBusy }}
    >
      <Icon name="uploadFile" size={26} color={color.primary} />
      <Text style={styles.title}>{isBusy ? 'Reading the file…' : 'Choose an Excel file'}</Text>
      <Text style={styles.subtitle}>{HINT}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 26,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: color.overlayDivider,
    backgroundColor: color.sheet,
  },
  title: { fontFamily: font.eyebrow, fontSize: 15, color: color.primary },
  subtitle: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
