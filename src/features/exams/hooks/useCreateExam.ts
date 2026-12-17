import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { savePendingExam } from '../actions';
import { useChargeFlow } from './useChargeFlow';
import { useExamForm } from './useExamForm';
import { useExamTopic, type ExamTopic } from './useExamTopic';
import { useReminderPermission } from './useReminderPermission';
import { useSpendConfirmation } from './useSpendConfirmation';
import { serverNow } from '@/lib/serverClock';

/** Everything the Create exam screen shows and does: the form, the topic, the charge flow and the reminder permission. */
export function useCreateExam(initialTopicId: string | undefined) {
  const form = useExamForm();
  const { applyTopic } = form;
  const topic = useExamTopic(initialTopicId, applyTopic);
  const reminderPermission = useReminderPermission();
  const [problem, setProblem] = useState<string | null>(null);
  const isScheduling = form.isScheduled;

  const flow = useChargeFlow(
    useCallback(
      (attemptId: string) => {
        // A scheduled exam goes back to where the student was; one started now opens straight away.
        if (isScheduling) {
          if (router.canGoBack()) router.back();
          else router.replace('/(tabs)');
        } else router.replace({ pathname: '/exam/[id]/take', params: { id: attemptId } });
      },
      [isScheduling],
    ),
  );
  const { begin } = flow;
  const { buildPlan, findProblem } = form;
  const confirmation = useSpendConfirmation();
  const { ask } = confirmation;

  const submit = useCallback(() => {
    const now = serverNow();
    const plan = buildPlan(now);
    if (!plan) {
      setProblem(findProblem(now) ?? 'Check the exam details.');
      return;
    }
    setProblem(null);
    // Asks first; only a Yes starts the charge flow.
    ask(isScheduling ? 'schedule' : 'create', plan.itemCount, () => void begin(() => savePendingExam(plan)));
  }, [ask, begin, buildPlan, findProblem, isScheduling]);

  const toggleSchedule = useCallback(
    (next: boolean) => {
      form.setIsScheduled(next);
      // The phone's prompt comes now, as the reminder is being asked for.
      if (next && reminderPermission.permission?.canAsk) void reminderPermission.ask();
    },
    [form, reminderPermission],
  );

  const chooseTopic = useCallback((choice: ExamTopic['id']) => topic.choose(choice), [topic]);

  return {
    form,
    topic: topic.state,
    retryTopic: topic.retry,
    chooseTopic,
    flow,
    confirmation,
    reminderPermission,
    toggleSchedule,
    submit,
    visibleProblem: problem,
  };
}
