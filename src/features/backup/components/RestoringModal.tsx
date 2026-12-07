import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';

/** Shown while a restore replaces the data. It cannot be dismissed: the screen stays until it is done. */
export function RestoringModal({ visible }: { visible: boolean }) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
      <View style={styles.scrim}>
        <View style={styles.card} accessibilityLiveRegion="polite">
          <ActivityIndicator color={color.primary} />
          <Text style={styles.label}>Restoring your topics and exams…</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(23, 34, 51, 0.45)', alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.surface, borderRadius: radius.field, paddingHorizontal: 22, paddingVertical: 18 },
  label: { fontFamily: font.uiRegular, fontSize: 14.5, color: color.ink },
});
