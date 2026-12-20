import { useCallback, useRef, useState } from 'react';
import { usePoints } from '@/state/PointsProvider';
import type { NewExamPlan } from '../actions';
import { balanceAfterUnits, costOfExam, fixedItemCount, MAX_EXAM_NAME_LENGTH, NO_QUESTIONS_MESSAGE, suggestExamName } from '../examDraft';
import { buildDefaultSchedule, buildEarliestScheduleDay, composeScheduledAt, computeReminderAt, isScheduleInPast, parseRemindMinutes } from '../scheduleTimes';
import type { ExamTopic } from './useExamTopic';
import { serverNow } from '@/lib/serverClock';

const DEFAULT_REMIND_MINUTES = '30';

/**
 * The create-exam form: its fields, and everything worked out from them (the
 * cost, the balance after, what is wrong). No saving here; `useCreateExam` does that.
 */
export function useExamForm() {
  const { balanceUnits } = usePoints();
  const [name, setNameState] = useState('');
  const isNameEditedRef = useRef(false);
  const [topic, setTopic] = useState<ExamTopic | null>(null);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleChoices, setShuffleChoices] = useState(true);
  const [isScheduled, setIsScheduled] = useState(false);
  const [initialSchedule] = useState(() => buildDefaultSchedule(serverNow()));
  // The date field's first offer, today in Manila: read once, as the form opens.
  const [earliestDay] = useState(() => buildEarliestScheduleDay(serverNow()));
  const [day, setDayState] = useState(initialSchedule.day);
  const [clockTime, setClockTimeState] = useState(initialSchedule.clockTime);
  // When the schedule was last touched: what "has the reminder time passed" is judged against while drawing, since a render may not read the clock.
  const [touchedAt, setTouchedAt] = useState(() => serverNow());
  const [remindText, setRemindText] = useState(DEFAULT_REMIND_MINUTES);

  // Every topic, whatever questions are in it, makes an exam of all its questions (up to the 100 an exam holds), so the count
  // is not chosen. It follows the topic when "Change" picks another.
  const itemCount = fixedItemCount(topic?.questionCount ?? 0);
  const costUnits = costOfExam(itemCount);
  const hasNothingToPick = itemCount < 1;
  const scheduledAt = isScheduled ? composeScheduledAt(day, clockTime) : null;
  const remindMinutes = parseRemindMinutes(remindText);

  const setName = useCallback((next: string) => {
    isNameEditedRef.current = true;
    setNameState(next.slice(0, MAX_EXAM_NAME_LENGTH));
  }, []);

  /** A topic was read (first load or "Change"): its name suggestion. */
  const applyTopic = useCallback((next: ExamTopic) => {
    setTopic(next);
    if (!isNameEditedRef.current) setNameState(suggestExamName(next.title, next.examCount));
  }, []);

  const setDay = useCallback((next: Date) => {
    setTouchedAt(serverNow());
    setDayState(next);
  }, []);
  const setClockTime = useCallback((next: Date) => {
    setTouchedAt(serverNow());
    setClockTimeState(next);
  }, []);
  const changeRemindText = useCallback((text: string) => {
    setTouchedAt(serverNow());
    setRemindText(text.replace(/\D/g, '').slice(0, 4));
  }, []);

  /** What is wrong with the form, judged at `now` (the moment of submitting). Null when it can be saved. */
  function findProblem(now: number): string | null {
    if (name.trim() === '') return 'Give the exam a name.';
    if (hasNothingToPick) return NO_QUESTIONS_MESSAGE;
    if (scheduledAt !== null && isScheduleInPast(scheduledAt, now)) return 'Pick a time that has not passed yet.';
    return null;
  }

  /** The exam as asked for, for saving, judged at `now`. Null while the form has a problem. */
  function buildPlan(now: number): NewExamPlan | null {
    if (!topic || name.trim() === '' || hasNothingToPick) return null;
    if (scheduledAt !== null && isScheduleInPast(scheduledAt, now)) return null;
    return {
      examName: name.trim(),
      topicId: topic.id,
      itemCount,
      shuffleQuestions,
      shuffleChoices,
      schedule: scheduledAt === null ? null : { scheduledAt, remindMinutesBefore: remindMinutes },
    };
  }

  return {
    name,
    setName,
    topic,
    applyTopic,
    itemCount,
    costUnits,
    balanceUnits,
    balanceAfter: balanceAfterUnits(balanceUnits, costUnits),
    shuffleQuestions,
    setShuffleQuestions,
    shuffleChoices,
    setShuffleChoices,
    isScheduled,
    setIsScheduled,
    day,
    earliestDay,
    setDay,
    clockTime,
    setClockTime,
    remindText,
    changeRemindText,
    reminderAt: scheduledAt === null ? null : computeReminderAt(scheduledAt, remindMinutes, touchedAt),
    scheduledAt,
    remindMinutes,
    findProblem,
    buildPlan,
  };
}

export type ExamForm = ReturnType<typeof useExamForm>;
