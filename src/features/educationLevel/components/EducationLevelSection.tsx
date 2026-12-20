import { router } from 'expo-router';
import React, { useEffect, useEffectEvent, useState } from 'react';
import { afterModalDismiss } from '@/components/ConfirmDeleteModal';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { useIsServerUnreachable } from '@/state/useIsServerUnreachable';
import { describeEducationLevel } from '@/features/educationLevel/levelLabels';
import { useEducationLevelChange, type LevelTarget } from '../hooks/useEducationLevelChange';
import { LEVEL_WORDS } from '../levelWords';
import { LevelChangeModal } from './LevelChangeModal';
import { LevelPickerDialog } from './LevelPickerDialog';

/** Settings' "Education level" group: the current level, tap to change. Another level costs points and changes the templates on offer; nothing on the phone is erased. */
export function EducationLevelSection() {
  const change = useEducationLevelChange();
  const [isPicking, setIsPicking] = useState(false);
  const [chosen, setChosen] = useState<LevelTarget | null>(null);
  const { level, otherText } = change;
  const isOffline = useIsServerUnreachable();

  // Asked once the picker has finished closing (iOS drops a modal opened over one that is closing).
  const ask = useEffectEvent((target: LevelTarget) => {
    setChosen(null);
    change.choose(target);
  });
  useEffect(() => {
    if (chosen === null) return;
    return afterModalDismiss(() => ask(chosen));
  }, [chosen]);

  const summary = level ? describeEducationLevel(level, otherText) : LEVEL_WORDS.rowNotLoaded;
  const row: SettingRow = !level
    ? {
        icon: 'level',
        label: 'Education level',
        hint: LEVEL_WORDS.rowNotLoaded,
      }
    : isOffline
      ? {
          icon: 'level',
          label: 'Education level',
          hint: LEVEL_WORDS.rowOffline,
          value: summary,
          disabledLabel: `Education level, ${summary}. ${LEVEL_WORDS.rowOffline}.`,
        }
      : {
          icon: 'level',
          label: 'Education level',
          hint: LEVEL_WORDS.rowHint(change.costUnits),
          value: summary,
          onPress: () => setIsPicking(true),
        };
  const asked = change.asked;
  return (
    <>
      <SettingsSection icon="level" title="Education level" summary={summary} rows={[row]} />
      {level && (
        <LevelPickerDialog
          visible={isPicking}
          level={level}
          otherText={otherText}
          onSave={(next, text) => {
            setIsPicking(false);
            setChosen({ level: next, otherText: text });
          }}
          onCancel={() => setIsPicking(false)}
        />
      )}
      <LevelChangeModal
        visible={asked !== null}
        levelLabel={asked ? describeEducationLevel(asked.level, asked.otherText) : ''}
        costUnits={change.costUnits}
        balanceUnits={change.balanceUnits}
        shortByUnits={change.shortByUnits}
        isBusy={change.isChanging}
        errorMessage={change.errorMessage}
        onNo={change.dismiss}
        onYes={() => void change.confirm()}
        onGetPoints={(path) => {
          change.dismiss();
          router.push(path);
        }}
      />
    </>
  );
}
