import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { color, radius } from '@/theme/theme';
import { DeclareAgeFields, type DeclaredAgeForm } from './DeclareAgeFields';
import { UnderAgeRefusal } from './UnderAgeRefusal';

type Props = { age: DeclaredAgeForm; isBusy: boolean; onContinue: () => void; onCancel: () => void };

/**
 * "Your birth month and year": opens when Create account is tapped, or when Google or Apple signed in a person who has
 * no account yet and the server needs the age. Drawn by the app, not as a native alert, so another modal closing cannot
 * drop it. Under 11 it turns into the refusal. Android's back is Cancel.
 */
export function DeclareAgeDialog({ age, isBusy, onContinue, onCancel }: Props) {
  return (
    <Modal visible={age.isOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={isBusy ? undefined : onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          {age.isRefused ? <UnderAgeRefusal onClose={onCancel} /> : <DeclareAgeFields age={age} isBusy={isBusy} onContinue={onContinue} onCancel={onCancel} />}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23, 34, 51, 0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: color.sheet, borderRadius: radius.sheet, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 16 },
});
