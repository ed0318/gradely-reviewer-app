import { useCallback, useMemo, useState } from 'react';
import { usePreferences } from '@/features/preferences/hooks/usePreferences';
import { saveTemplateBoard } from '@/features/preferences/preferenceActions';
import { useSignedInSession } from '@/state/AccountProvider';
import { listSubjectsWithTemplates } from '../templateCatalog';
import type { BoardExam, TemplateLevel, TemplateSubject } from '../templateTypes';

export type TemplateSubjectsState =
  | { status: 'loading' }
  | { status: 'no_level' }
  | { status: 'other' }
  | { status: 'ready'; level: TemplateLevel; board: BoardExam | null; subjects: TemplateSubject[] };

/**
 * What the subjects screen lists: the level's subjects that have questions (from the account on this phone, so it works offline),
 * and for Board exam the board kept in the preferences, LET until another is picked. A Board exam list waits for the preferences, so
 * LET never flashes before the saved board. A pick shows at once and is saved in the background; a failed save is logged and the pick
 * holds for this visit.
 */
export function useTemplateSubjects() {
  const { account } = useSignedInSession();
  const level = account.educationLevel ?? null;
  const { status: preferencesStatus, preferences } = usePreferences();
  const [pickedBoard, setPickedBoard] = useState<BoardExam | null>(null);
  const board = pickedBoard ?? preferences.templateBoard;

  const chooseBoard = useCallback((next: BoardExam) => {
    setPickedBoard(next);
    saveTemplateBoard(next).catch((error: unknown) => console.warn('[reviewer] template board not saved', error));
  }, []);

  const state = useMemo<TemplateSubjectsState>(() => {
    if (level === null) return { status: 'no_level' };
    if (level === 'other') return { status: 'other' };
    if (level === 'board_exam' && preferencesStatus === 'loading') return { status: 'loading' };
    const levelBoard = level === 'board_exam' ? board : null;
    return { status: 'ready', level, board: levelBoard, subjects: listSubjectsWithTemplates(level, levelBoard) };
  }, [level, preferencesStatus, board]);

  return { state, board, chooseBoard };
}
