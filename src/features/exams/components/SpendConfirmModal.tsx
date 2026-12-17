import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { calculateExamCostUnits, formatPointsWithUnit } from '@/lib/pointUnits';
import { color, font, radius } from '@/theme/theme';
import type { SpendRequest } from '../hooks/useSpendConfirmation';

type Props = {
  /** What is being asked about, or null while nothing is. */
  request: SpendRequest | null;
  onCancel: () => void;
  onConfirm: () => void;
};

const TITLES: Record<SpendRequest['kind'], string> = {
  create: 'Create this exam',
  schedule: 'Schedule this exam',
  retake: 'Retake this exam',
};

/** A plain "are you sure?" with No and Yes, in the look of the app's NoticeModal card. Never full screen. */
export function SpendConfirmModal({ request, onCancel, onConfirm }: Props) {
  const itemCount = request?.itemCount ?? 0;
  // Priced only while asking: the modal stays mounted (hidden) with no request, and 0 items is not a valid exam.
  const cost = request === null ? '' : formatPointsWithUnit(calculateExamCostUnits(itemCount));
  return (
    <Modal visible={request !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.badge}>
            <Icon name="faq" size={24} color={color.primary} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {TITLES[request?.kind ?? 'create']}
          </Text>
          <Text style={styles.body}>{`This uses ${cost} for ${itemCount} ${itemCount === 1 ? 'item' : 'items'}. Are you sure you want to proceed?`}</Text>
          <View style={styles.actions}>
            <Button label="No" variant="outline" onPress={onCancel} style={styles.action} />
            <Button label="Yes" onPress={onConfirm} style={styles.action} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23, 34, 51, 0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: color.sheet, borderRadius: radius.sheet, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 20, alignItems: 'center' },
  badge: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primaryTint },
  title: { fontFamily: font.sheetTitle, fontSize: 19, letterSpacing: -0.3, color: color.ink, textAlign: 'center', marginTop: 14 },
  body: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted, textAlign: 'center', marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 20 },
  action: { flex: 1 },
});
