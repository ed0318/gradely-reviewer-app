import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EDUCATION_LEVELS, MAX_OTHER_LEVEL_LENGTH, type EducationLevel } from '@/api/educationLevel';
import { EditorDialog, Field } from '@/components/EditorDialog';
import { ChoiceRow } from '@/features/preferences/components/ChoiceRow';
import { LEVEL_LABELS } from '@/features/educationLevel/levelLabels';
import { LEVEL_WORDS } from '../levelWords';

type Props = {
  visible: boolean;
  level: EducationLevel;
  otherText: string | null;
  isSaving?: boolean;
  onSave: (level: EducationLevel, otherText: string | null) => void;
  onCancel: () => void;
};

/** The levels as single-choice rows; Other opens a text field (1 to 60 characters). Editing that text alone is free. */
export function LevelPickerDialog({ visible, level, otherText, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(level);
  const [draftOther, setDraftOther] = useState(otherText ?? '');
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(level);
      setDraftOther(otherText ?? '');
    }
  }
  const trimmed = draftOther.trim();
  const isOtherMissing = draft === 'other' && trimmed.length === 0;
  return (
    <EditorDialog
      visible={visible}
      title="Education level"
      dirty={draft !== level || (draft === 'other' && trimmed !== (otherText ?? ''))}
      saveDisabled={isOtherMissing}
      onSave={() => onSave(draft, draft === 'other' ? trimmed : null)}
      onCancel={onCancel}
    >
      <View style={styles.list} accessibilityRole="radiogroup">
        {EDUCATION_LEVELS.map((key) => (
          <ChoiceRow key={key} label={LEVEL_LABELS[key]} isPicked={draft === key} onPick={() => setDraft(key)} />
        ))}
      </View>
      {draft === 'other' && (
        <Field
          label={LEVEL_WORDS.otherLabel}
          value={draftOther}
          placeholder={LEVEL_WORDS.otherPlaceholder}
          onChangeText={(text) => setDraftOther(text.slice(0, MAX_OTHER_LEVEL_LENGTH))}
          style={styles.other}
        />
      )}
    </EditorDialog>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  other: { marginTop: 14 },
});
