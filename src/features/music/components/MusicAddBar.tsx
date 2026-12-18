import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color } from '@/theme/theme';

type Props = { isAdding: boolean; isSongsFull: boolean; isLinksFull: boolean; onAddSongs: () => void; onAddLink: () => void };

/** "Add from phone" and "Add link": side by side, one per line at large text. Both are off while songs are being copied. */
export function MusicAddBar({ isAdding, isSongsFull, isLinksFull, onAddSongs, onAddLink }: Props) {
  const isLargeText = useIsLargeText();
  return (
    <View style={[styles.row, isLargeText && styles.stacked]}>
      <Button
        label={isAdding ? 'Adding…' : 'Add from phone'}
        isBusy={isAdding}
        isDisabled={isSongsFull || isAdding}
        onPress={onAddSongs}
        leading={<Icon name="add" size={19} color={color.onPrimary} />}
        style={styles.button}
      />
      <Button label="Add link" variant="outline" isDisabled={isLinksFull || isAdding} onPress={onAddLink} leading={<Icon name="link" size={19} color={color.primary} />} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  stacked: { flexDirection: 'column' },
  button: { flex: 1 },
});
