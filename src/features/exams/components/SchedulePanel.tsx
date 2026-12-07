import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DateTimeField } from '@/components/DateTimeField';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import type { ExamForm } from '../hooks/useExamForm';
import type { useReminderPermission } from '../hooks/useReminderPermission';
import { ReminderMinutesField } from './ReminderMinutesField';

function formatWhen(when: number): string {
  const date = new Date(when);
  return `${date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

/** Date, time and "minutes before" for the reminder, and one line saying exactly when it will ring. */
export function SchedulePanel({ form, permission }: { form: ExamForm; permission: ReturnType<typeof useReminderPermission> }) {
  const isBlocked = permission.permission !== null && !permission.permission.isGranted && !permission.permission.canAsk;

  let remindLine = 'No reminder. Enter minutes to get one.';
  if (form.remindMinutes !== null && form.scheduledAt !== null) {
    remindLine =
      form.reminderAt === null
        ? 'That reminder time has already passed.'
        : form.remindMinutes === 0
          ? `Reminder when it starts, ${formatWhen(form.scheduledAt)}`
          : `Reminder ${formatWhen(form.reminderAt)}`;
  }

  return (
    <View style={styles.root}>
      <DateTimeField label="DATE" mode="date" value={form.day} onChange={form.setDay} minimumDate={new Date()} />
      <DateTimeField label="TIME" mode="time" value={form.clockTime} onChange={form.setClockTime} />
      <ReminderMinutesField value={form.remindText} onChangeText={form.changeRemindText} />
      <View style={styles.note}>
        <Icon name="bell" size={14} color={color.inkMuted} />
        <Text style={styles.noteText}>{remindLine}</Text>
      </View>
      {isBlocked && (
        <Pressable onPress={permission.openPhoneSettings} style={styles.blocked} accessibilityRole="button" accessibilityLabel="Notifications are off for this app. Open phone settings">
          <Text style={styles.blockedText}>Notifications are off for this app, so no reminder will ring. Open settings</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, padding: 16, backgroundColor: color.paper },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noteText: { flex: 1, fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  blocked: { minHeight: 44, justifyContent: 'center' },
  blockedText: { fontFamily: font.eyebrow, fontSize: 12.5, color: color.primary },
});
