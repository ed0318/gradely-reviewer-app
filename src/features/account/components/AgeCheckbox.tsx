import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';

/** What shows under the box after a tap on Create account (or Apple or Google) with it empty. */
export const AGE_BOX_ERROR = 'Tap the box to confirm you are 16 or older.';

type Props = { isTicked: boolean; showsError: boolean; isDisabled: boolean; onToggle: () => void };

/** The required, unticked "I'm 16 or older" box above Create account. The server keeps only that it was ticked, and when. */
export function AgeCheckbox({ isTicked, showsError, isDisabled, onToggle }: Props) {
  return (
    <View style={styles.root}>
      <Pressable
        onPress={onToggle}
        disabled={isDisabled}
        accessibilityRole="checkbox"
        accessibilityLabel="I am 16 or older"
        accessibilityState={{ checked: isTicked, disabled: isDisabled }}
        hitSlop={8}
        style={styles.row}
      >
        <Icon name={isTicked ? 'checkOn' : 'checkOff'} size={24} color={isTicked ? color.primary : color.inkMuted} />
        <Text style={styles.label}>I'm 16 or older</Text>
      </Pressable>
      {showsError && !isTicked && <FormMessage text={AGE_BOX_ERROR} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  label: { flex: 1, fontFamily: font.uiRegular, fontSize: 14, color: color.ink },
});
