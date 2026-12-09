import React, { useState } from 'react';
import { DateTimeField } from '@/components/DateTimeField';
import { EditorDialog } from '@/components/EditorDialog';
import { clockToDate } from '../formatStudyDay';

type Props = {
  visible: boolean;
  hour: number;
  minute: number;
  onSave: (time: { hour: number; minute: number }) => void;
  onCancel: () => void;
};

/** "Reminder time". No Clear: turning the Daily reminder switch off is how a student clears it, and the time is kept. */
export function ReminderTimeDialog({ visible, hour, minute, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(() => clockToDate(hour, minute));
  const [wasVisible, setWasVisible] = useState(visible);
  // Each time it opens the field starts again from what is saved (set while rendering, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(clockToDate(hour, minute));
  }
  const draftTime = { hour: draft.getHours(), minute: draft.getMinutes() };
  return (
    <EditorDialog
      visible={visible}
      title="Reminder time"
      subtitle="The reminder rings every day at this time, on this phone."
      dirty={draftTime.hour !== hour || draftTime.minute !== minute}
      onSave={() => onSave(draftTime)}
      onCancel={onCancel}
    >
      <DateTimeField label="TIME" mode="time" value={draft} onChange={setDraft} />
    </EditorDialog>
  );
}
