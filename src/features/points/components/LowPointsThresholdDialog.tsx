import React, { useState } from 'react';
import { EditorDialog, Field } from '@/components/EditorDialog';

type Props = {
  visible: boolean;
  /** Whole points, as saved. What the field starts with each time the dialog opens. */
  initialPoints: string;
  onSave: (points: string) => void;
  onCancel: () => void;
};

/** "Alert me below": the number of points, typed in gradely-app's small editor dialog. */
export function LowPointsThresholdDialog({ visible, initialPoints, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initialPoints);
  const [wasVisible, setWasVisible] = useState(visible);
  // Each time it opens the field starts again from what is saved (set while rendering, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(initialPoints);
  }
  const hasDigits = draft.length > 0;
  return (
    <EditorDialog
      visible={visible}
      title="Alert me below"
      subtitle="Reviewer tells you on this phone when your points fall under this number."
      saveDisabled={!hasDigits}
      dirty={draft !== initialPoints}
      onSave={() => onSave(draft)}
      onCancel={onCancel}
    >
      <Field label="POINTS" value={draft} onChangeText={(text) => setDraft(text.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" autoFocus />
    </EditorDialog>
  );
}
