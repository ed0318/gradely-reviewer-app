import { useMemo, useState } from 'react';
import type { EducationLevel } from '@/api/educationLevel';
import { useSignedInSession } from '@/state/AccountProvider';
import { BOARD_EXAMS } from '../levelSubjects';
import { listSubjectsForLevel } from '../templateCatalog';
import type { BoardExam, SubjectSummary } from '../templateTypes';

export type TemplateSubjectsState = {
  /** Null while the account has none (or it is not known): the list asks to pick one first. */
  level: EducationLevel | null;
  otherText: string | null;
  boardKey: BoardExam;
  setBoardKey: (key: BoardExam) => void;
  /** The Board exam level with an exam that has no templates yet. */
  isBoardComingSoon: boolean;
  /** Subjects that have topics, in gradely-app's order. */
  readySubjects: SubjectSummary[];
  /** Subjects with no topics yet, in the same order. */
  comingSoonSubjects: SubjectSummary[];
};

/**
 * What the Templates screen shows: the subjects of the person's level only, from the account (the phone's copy, so it
 * works offline), split into those with topics and those that are coming soon. Board exam adds the LET / CSE / Nursing /
 * CPA filter; `other` has none.
 */
export function useTemplateSubjects(): TemplateSubjectsState {
  const { account } = useSignedInSession();
  const level = account.educationLevel ?? null;
  const [boardKey, setBoardKey] = useState<BoardExam>('let');
  const isBoardLevel = level === 'board_exam';
  const subjects = useMemo(() => (level ? listSubjectsForLevel(level, isBoardLevel ? boardKey : null) : []), [level, isBoardLevel, boardKey]);
  const readySubjects = useMemo(() => subjects.filter((subject) => subject.topicCount > 0), [subjects]);
  const comingSoonSubjects = useMemo(() => subjects.filter((subject) => subject.topicCount === 0), [subjects]);
  const isBoardComingSoon = isBoardLevel && BOARD_EXAMS.find((exam) => exam.key === boardKey)?.isAvailable === false;
  return { level, otherText: account.educationLevelOther ?? null, boardKey, setBoardKey, isBoardComingSoon, readySubjects, comingSoonSubjects };
}
