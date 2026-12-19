import React, { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { Note } from '@/components/Note';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { useNoticesSettingsRow } from '@/features/notices/useNoticesSettingsRow';
import { useDailyInspirationSettingsRows } from '@/features/preferences/hooks/useDailyInspirationSettingsRows';
import { useNextSoundSettingsRow } from '@/features/preferences/hooks/useNextSoundSettingsRow';
import { useVibrationSettingsRow } from '@/features/preferences/hooks/useVibrationSettingsRow';
import { ALERT_NOTIFICATIONS_OFF_LINE } from '@/notifications/alertNotificationsOffLine';
import { color, space } from '@/theme/theme';
import { useLowPointsAlert } from '../hooks/useLowPointsAlert';
import { pointWord } from '@/lib/pointUnits';
import { LowPointsThresholdDialog } from './LowPointsThresholdDialog';

/** Settings' "Notifications" group: All notifications (the list), Daily inspiration (with its show choice and "See the current quote"), Vibration, Sound on Next, the low points alert, the number it rings at, and a note on exam reminders, and under the group a note with Open settings when the phone will not let the alert ring. */
export function NotificationsSection() {
  const alert = useLowPointsAlert();
  const { row: allNotificationsRow, newBadge } = useNoticesSettingsRow();
  const inspirationRows = useDailyInspirationSettingsRows();
  const vibrationRow = useVibrationSettingsRow();
  const soundRow = useNextSoundSettingsRow();
  const [isEditingThreshold, setIsEditingThreshold] = useState(false);
  const openThreshold = useCallback(() => setIsEditingThreshold(true), []);
  const closeThreshold = useCallback(() => setIsEditingThreshold(false), []);
  const saveThreshold = useCallback(
    (points: string) => {
      alert.saveThresholdText(points);
      setIsEditingThreshold(false);
    },
    [alert],
  );
  // iOS has no live regions: say the blocked line aloud.
  useEffect(() => {
    if (alert.isBlocked && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(ALERT_NOTIFICATIONS_OFF_LINE);
  }, [alert.isBlocked]);
  if (!alert.isLoaded) return null;
  // The threshold is whole points, kept as text for the field.
  const thresholdWords = `${alert.thresholdText} ${pointWord(Number(alert.thresholdText))}`;

  const rows: SettingRow[] = [
    allNotificationsRow,
    ...inspirationRows,
    ...(vibrationRow ? [vibrationRow] : []),
    ...(soundRow ? [soundRow] : []),
    { icon: 'points', label: 'Low points alert', hint: 'A notification on this phone when you run low.', switch: { isOn: alert.isOn, onToggle: alert.toggle } },
    ...(alert.isOn ? [{ icon: 'edit' as const, label: 'Alert me below', value: thresholdWords, onPress: openThreshold }] : []),
    { icon: 'clock', label: 'Exam reminders', hint: 'Each exam keeps its own reminder. Set it when you schedule the exam.' },
  ];
  return (
    <>
      <SettingsSection
        icon="bell"
        title="Notifications"
        summary={alert.isOn ? `Low points alert below ${thresholdWords}` : 'Low points alert off'}
        badge={newBadge}
        badgeColor={color.primary}
        rows={rows}
      />
      {alert.isBlocked && (
        <View style={styles.note}>
          <Note tone="warn" icon="bell" text={ALERT_NOTIFICATIONS_OFF_LINE} actions={[{ label: 'Open settings', onPress: alert.openPhoneSettings }]} />
        </View>
      )}
      <LowPointsThresholdDialog visible={isEditingThreshold} initialPoints={alert.thresholdText} onSave={saveThreshold} onCancel={closeThreshold} />
    </>
  );
}

const styles = StyleSheet.create({
  note: { marginBottom: space.gap },
});
