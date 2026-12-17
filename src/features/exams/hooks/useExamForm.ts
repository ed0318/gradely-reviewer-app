import { useCallback, useRef, useState } from 'react';
import { usePoints } from '@/state/PointsProvider';
import type { NewExamPlan } from '../actions';
import { balanceAfterUnits, costOfExam, fixedItemCount, MAX_EXAM_NAME_LENGTH, NO_QUESTIONS_MESSAGE, suggestExamName } from '../examDraft';
import { clampTemplateExamCount, findTemplateExamBounds, TEMPLATE_EXAM_DEFAULT_ITEMS } from '../templateExamCount';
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

  // What the person typed or stepped to for a template exam (D-C9). May be out of range while typing: the form then has a problem.
  const [templateCount, setTemplateCount] = useState(TEMPLATE_EXAM_DEFAULT_ITEMS);

  const isTemplateTopic = topic !== null && topic.templateId !== null;
  // What a template exam draws from: every question of the topic, the person's own included.
  const poolCount = topic === null ? 0 : topic.questionCount;
  const templateBounds = findTemplateExamBounds(poolCount);
  // An own topic: fixed by the topic, every question in it. A template topic: the count asked for, or all of a small pool.
  // Either way it follows the topic when "Change" picks another.
  const itemCount = isTemplateTopic ? (templateBounds.isAll ? poolCount : templateCount) : fixedItemCount(topic?.questionCount ?? 0);
  const isCountInRange = !isTemplateTopic || (itemCount >= templateBounds.min && itemCount <= templateBounds.max);
  // An out-of-range typed count cannot be made (Create is blocked), but the price still shows what the nearest valid count costs.
  // The yellow summary above the price uses this same count, so the two never disagree.
  const pricedCount = isCountInRange ? itemCount : clampTemplateExamCount(itemCount, poolCount);
  const costUnits = costOfExam(pricedCount);
  const hasNothingToPick = isTemplateTopic ? poolCount < 1 : itemCount < 1;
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

  const typeTemplateCount = useCallback((text: string) => setTemplateCount(Number(text.replace(/\D/g, '').slice(0, 3))), []);
  const stepTemplateCount = useCallback(
    (direction: 1 | -1) => setTemplateCount((current) => clampTemplateExamCount(current + direction, poolCount)),
    [poolCount],
  );

  /** What is wrong with the form, judged at `now` (the moment of submitting). Null when it can be saved. */
  function findProblem(now: number): string | null {
    if (name.trim() === '') return 'Give the exam a name.';
    if (hasNothingToPick) return NO_QUESTIONS_MESSAGE;
    if (!isCountInRange) return `Pick ${templateBounds.min} to ${templateBounds.max} questions.`;
    if (scheduledAt !== null && isScheduleInPast(scheduledAt, now)) return 'Pick a time that has not passed yet.';
    return null;
  }

  /** The exam as asked for, for saving, judged at `now`. Null while the form has a problem. */
  function buildPlan(now: number): NewExamPlan | null {
    if (!topic || name.trim() === '' || hasNothingToPick || !isCountInRange) return null;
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
    pricedCount,
    isTemplateTopic,
    poolCount,
    templateBounds,
    isCountInRange,
    typeTemplateCount,
    stepTemplateCount,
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
