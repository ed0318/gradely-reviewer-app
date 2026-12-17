import { useMemo, useState } from 'react';
import type { EducationLevel } from '@/api/educationLevel';
import { useSignedInSession } from '@/state/AccountProvider';
import { listTemplatesForLevel } from '../templateCatalog';
import { BOARD_EXAMS } from '../levelSubjects';
import type { BoardExam, TemplateSummary } from '../templateTypes';

export type TemplateListState = {
  /** Null while the account has none (or it is not known): the list asks to pick one first. */
  level: EducationLevel | null;
  otherText: string | null;
  boardKey: BoardExam;
  setBoardKey: (key: BoardExam) => void;
  /** The Board exam level with an exam that has no templates yet. */
  isBoardComingSoon: boolean;
  templates: TemplateSummary[];
};

/**
 * What the template list shows: the person's level only, from the account (the phone's copy, so it works offline).
 * Board exam adds the LET / CSE / Nursing / CPA filter; `other` has none.
 */
export function useTemplateList(): TemplateListState {
  const { account } = useSignedInSession();
  const level = account.educationLevel ?? null;
  const [boardKey, setBoardKey] = useState<BoardExam>('let');
  const isBoardLevel = level === 'board_exam';
  const templates = useMemo(() => (level ? listTemplatesForLevel(level, isBoardLevel ? boardKey : null) : []), [level, isBoardLevel, boardKey]);
  const isBoardComingSoon = isBoardLevel && BOARD_EXAMS.find((exam) => exam.key === boardKey)?.isAvailable === false;
  return { level, otherText: account.educationLevelOther ?? null, boardKey, setBoardKey, isBoardComingSoon, templates };
}
