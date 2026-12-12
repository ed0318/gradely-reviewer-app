import { useEffect, useMemo, useRef } from 'react';
import { router } from 'expo-router';
import type { AttemptQuestion, Exam, ExamAttempt } from '@/db/records';
import { useLocalQuery } from '@/lib/query';
import type { GivenAnswer } from '../attemptActions';
import { readAttemptToTake, type AttemptRead } from '../attemptQueries';
import { examsQueryKeys } from '../examsQueryKeys';

export type AttemptToTake =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'missing' }
  /** Still being charged for: it cannot be taken yet. */
  | { status: 'waiting' }
  | { status: 'ready'; attempt: ExamAttempt; exam: Exam; questions: AttemptQuestion[]; given: Record<string, GivenAnswer> };

/**
 * Opens an attempt to take (`['exams','attempt',{attemptId}]`): starts it if it has not been, and reads its questions
 * and the answers already given, so a killed exam resumes where it was. A finished attempt goes straight to its
 * results. It reads once, when the screen opens, and again only on Try again (`attempt` changes): the exam change
 * signal leaves it out, because Take's own start and submit announce it and Take keeps its own answers.
 */
export function useAttemptToTake(attemptId: string, attempt: number): AttemptToTake {
  const { data, lastFailure, refetch } = useLocalQuery<AttemptRead>({
    queryKey: examsQueryKeys.attempt(attemptId),
    queryFn: (signal) => readAttemptToTake(attemptId, signal),
  });

  const askedRef = useRef(attempt);
  useEffect(() => {
    if (askedRef.current === attempt) return;
    askedRef.current = attempt;
    refetch();
  }, [attempt, refetch]);

  const isFinished = data?.status === 'finished';
  useEffect(() => {
    if (isFinished) router.replace({ pathname: '/exam/[id]/results', params: { id: attemptId } });
  }, [isFinished, attemptId]);

  return useMemo<AttemptToTake>(() => {
    if (data === undefined) return lastFailure !== null ? { status: 'error' } : { status: 'loading' };
    return data.status === 'finished' ? { status: 'loading' } : data;
  }, [data, lastFailure]);
}
