import React, { useCallback, useState } from 'react';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { useLowPointsAlert } from '../hooks/useLowPointsAlert';
import { LowPointsThresholdDialog } from './LowPointsThresholdDialog';

/** Settings' "Notifications" group: the low points alert, the number it rings at, and a note on exam reminders. */
export function LowPointsAlertSection() {
  const alert = useLowPointsAlert();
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
  if (!alert.isLoaded) return null;

  const rows: SettingRow[] = [
    { icon: 'points', label: 'Low points alert', hint: 'A notification on this phone when you run low.', switch: { isOn: alert.isOn, onToggle: alert.toggle } },
    ...(alert.isOn ? [{ icon: 'edit' as const, label: 'Alert me below', value: `${alert.thresholdText} points`, onPress: openThreshold }] : []),
    { icon: 'clock', label: 'Exam reminders', hint: 'Each exam keeps its own reminder. Set it when you schedule the exam.' },
  ];
  return (
    <>
      <SettingsSection
        icon="bell"
        title="Notifications"
        summary={alert.isOn ? `Low points alert below ${alert.thresholdText} points` : 'Low points alert off'}
        rows={rows}
      />
      <LowPointsThresholdDialog visible={isEditingThreshold} initialPoints={alert.thresholdText} onSave={saveThreshold} onCancel={closeThreshold} />
    </>
  );
}
