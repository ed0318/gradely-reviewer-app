import React, { useState } from 'react';
import { EditorDialog, Field } from '@/components/EditorDialog';
import { parseDailyGoal } from '../studyCalendar';

type Props = {
  visible: boolean;
  /** The saved goal, or null. */
  savedGoal: number | null;
  onSave: (goal: number) => void;
  /** Removes the saved goal. Offered only when one is saved. */
  onClear: () => void;
  onCancel: () => void;
};

const GOAL_ERROR = 'Enter a whole number from 1 to 500.';

/** "Daily goal": a whole number from 1 to 500, checked when the student taps Save. */
export function DailyGoalDialog({ visible, savedGoal, onSave, onClear, onCancel }: Props) {
  const savedText = savedGoal === null ? '' : String(savedGoal);
  const [draft, setDraft] = useState(savedText);
  const [error, setError] = useState<string | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  // Each time it opens the field starts again from what is saved (set while rendering, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(savedText);
      setError(null);
    }
  }

  const save = () => {
    const parsed = parseDailyGoal(draft);
    if ('error' in parsed) return setError(GOAL_ERROR);
    onSave(parsed.goal);
  };

  return (
    <EditorDialog
      visible={visible}
      title="Daily goal"
      subtitle="How many questions to study each day. Exam answers and flashcards you mark both count."
      error={error}
      saveDisabled={draft.length === 0}
      dirty={draft !== savedText}
      onSave={save}
      onCancel={onCancel}
      onDelete={savedGoal !== null ? onClear : undefined}
      deleteLabel="Clear"
    >
      <Field
        label="QUESTIONS A DAY"
        value={draft}
        onChangeText={(text) => {
          setDraft(text.replace(/\D/g, '').slice(0, 3));
          setError(null);
        }}
        placeholder="20"
        keyboardType="number-pad"
        autoFocus
      />
    </EditorDialog>
  );
}
