import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { usePreferences } from '@/features/preferences/hooks/usePreferences';
import { saveTemplateBoard, saveTemplateGrade } from '@/features/preferences/preferenceActions';
import { useSignedInSession } from '@/state/AccountProvider';
import type { GradedLevel } from '../gradeSubjects';
import { hasGradeChoice, listGradesWithTemplates, listSubjectsWithTemplates } from '../templateCatalog';
import { describeGradeShown } from '../templateImportWords';
import type { BoardExam, SchoolGrade, TemplateLevel, TemplateSubject } from '../templateTypes';

export type TemplateSubjectsState =
  | { status: 'loading' }
  | { status: 'no_level' }
  | { status: 'other' }
  | {
      status: 'ready';
      level: TemplateLevel;
      board: BoardExam | null;
      subjects: TemplateSubject[];
      /** The grades the picker offers; empty when there is nothing to choose (no picker). */
      grades: SchoolGrade[];
      /** The grade applied, one of `grades`; null = all grades. */
      grade: SchoolGrade | null;
    };

/**
 * A grade tapped on this screen. It stands in for the saved grade only until the save is answered: `heldOver` is set when the write failed, and
 * then it holds the grade the file still has, so the pick lasts this visit until another screen saves a different grade.
 */
type PickedGrade = { grade: SchoolGrade | null; heldOver?: { saved: SchoolGrade | null } };

const isGradedLevel = (level: TemplateLevel): level is GradedLevel => level === 'elementary' || level === 'high_school';

/**
 * What the subjects screen lists: the level's subjects that have questions (from the account on this phone, so it works offline),
 * for Board exam the board kept in the preferences (LET until another is picked), and for Elementary and High School the grade kept per
 * level (all grades until one is picked). The list waits for the preferences, so "All" or LET never flash before the saved pick. A pick shows
 * at once and is saved in the background; once every save of this screen is written the saved preferences are the only truth again, so a grade
 * saved from another screen shows here as soon as this one is back. A failed save is logged and the pick holds for this visit, until another
 * screen saves a different grade. A saved grade that has no sets any more reads as all grades, and the file is left as it is.
 */
export function useTemplateSubjects() {
  const { account } = useSignedInSession();
  const level = account.educationLevel ?? null;
  const { status: preferencesStatus, preferences } = usePreferences();
  const [pickedBoard, setPickedBoard] = useState<BoardExam | null>(null);
  const [pickedGrades, setPickedGrades] = useState<Partial<Record<GradedLevel, PickedGrade>>>({});
  const savesOut = useRef<Record<GradedLevel, number>>({ elementary: 0, high_school: 0 });
  const isMounted = useRef(true);
  const savedGrades = useRef(preferences.templateGrades);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  useEffect(() => {
    savedGrades.current = preferences.templateGrades;
  });
  const board = pickedBoard ?? preferences.templateBoard;

  const chooseBoard = useCallback((next: BoardExam) => {
    setPickedBoard(next);
    saveTemplateBoard(next).catch((error: unknown) => console.warn('[reviewer] template board not saved', error));
  }, []);

  const chooseGrade = useCallback(
    (next: SchoolGrade | null) => {
      if (level !== 'elementary' && level !== 'high_school') return;
      savesOut.current[level] += 1;
      setPickedGrades((held) => ({ ...held, [level]: { grade: next } }));
      AccessibilityInfo.announceForAccessibility(describeGradeShown(next));
      const settle = (change: (held: Partial<Record<GradedLevel, PickedGrade>>) => Partial<Record<GradedLevel, PickedGrade>>) => {
        savesOut.current[level] -= 1;
        // A later pick of this screen is still being saved: its answer decides.
        if (savesOut.current[level] === 0 && isMounted.current) setPickedGrades(change);
      };
      saveTemplateGrade(level, next).then(
        () => {
          // What the file holds now, set here and not in the effect: the render that follows can come after a later save answers.
          savedGrades.current = { ...savedGrades.current, [level]: next };
          settle(({ [level]: _written, ...rest }) => rest);
        },
        (error: unknown) => {
          console.warn('[reviewer] template grade not saved', error);
          settle((held) => ({ ...held, [level]: { grade: next, heldOver: { saved: savedGrades.current[level] } } }));
        },
      );
    },
    [level],
  );

  const state = useMemo<TemplateSubjectsState>(() => {
    if (level === null) return { status: 'no_level' };
    if (level === 'other') return { status: 'other' };
    if ((level === 'board_exam' || isGradedLevel(level)) && preferencesStatus === 'loading') return { status: 'loading' };
    const levelBoard = level === 'board_exam' ? board : null;
    if (!isGradedLevel(level)) return { status: 'ready', level, board: levelBoard, subjects: listSubjectsWithTemplates(level, levelBoard, null), grades: [], grade: null };
    const grades = hasGradeChoice(level) ? listGradesWithTemplates(level) : [];
    const saved = preferences.templateGrades[level];
    const picked = pickedGrades[level];
    const wanted = picked !== undefined && (picked.heldOver === undefined || picked.heldOver.saved === saved) ? picked.grade : saved;
    const grade = wanted !== null && wanted !== undefined && grades.includes(wanted) ? wanted : null;
    return { status: 'ready', level, board: null, subjects: listSubjectsWithTemplates(level, null, grade), grades, grade };
  }, [level, preferencesStatus, board, pickedGrades, preferences.templateGrades]);

  return { state, board, chooseBoard, chooseGrade };
}
