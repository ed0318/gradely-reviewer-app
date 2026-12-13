import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font, radius } from '@/theme/theme';

type Props = { visible: boolean; onConfirm: () => void; onCancel: () => void };

/**
 * "One more thing": Google or Apple signed in a person who has no account yet, and the server will not make one until
 * they say they are 16 or older. Drawn by the app, not as a native alert, so another modal closing cannot drop it.
 * Android's back is Cancel.
 */
export function AgeConfirmationDialog({ visible, onConfirm, onCancel }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            One more thing
          </Text>
          <Text style={styles.body}>Confirm you are 16 or older to finish making your account.</Text>
          <View style={styles.buttons}>
            <Button label="I am 16 or older" onPress={onConfirm} />
            <Button label="Cancel" variant="quiet" onPress={onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23, 34, 51, 0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: color.sheet, borderRadius: radius.sheet, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 16, gap: 10 },
  title: { fontFamily: font.sheetTitle, fontSize: 19, letterSpacing: -0.3, color: color.ink, textAlign: 'center' },
  body: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted, textAlign: 'center' },
  buttons: { gap: 4, marginTop: 10 },
});
