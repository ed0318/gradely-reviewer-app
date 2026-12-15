import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { readTopicParam, resolveTopicLink } from '../progressTopicLink';
import { ALL_TOPICS } from '../weakSpotsTopicFilter';
import type { WeakSpotsTopicFilter } from './useWeakSpotsTopicFilter';

/**
 * A topic Progress was sent to (the Topic screen's "See progress for this topic"). The `topicId` param is read once and
 * cleared at once, so a later visit to the tab starts as it was left. When the TOPIC menu is read, a topic with a
 * finished exam is chosen; one without stays on All topics and `noExamTopicId` names it for a note. The note goes when
 * the student picks a topic (`chooseTopic`, the TOPIC field's change handler), or when a fresh read of the menu finds
 * the topic after all (then it is chosen).
 */
export function useProgressTopicLink(filter: WeakSpotsTopicFilter) {
  const { topicId: param } = useLocalSearchParams<{ topicId?: string | string[] }>();
  const router = useRouter();
  const { options, choice, choose } = filter;
  const paramTopicId = readTopicParam(param);
  const [seenParamTopicId, setSeenParamTopicId] = useState<string | null>(null);
  const [linkedTopicId, setLinkedTopicId] = useState<string | null>(null);
  /** The outcome already applied for the linked topic ("id:choose" or "id:noFinishedExam"), so a re-render applies nothing twice. */
  const appliedRef = useRef<string | null>(null);

  // A new param is taken into state while rendering (React's way to follow a prop), then cleared from the route below.
  if (paramTopicId !== seenParamTopicId) {
    setSeenParamTopicId(paramTopicId);
    if (paramTopicId !== null) setLinkedTopicId(paramTopicId);
  }

  useEffect(() => {
    if (paramTopicId === null) return;
    appliedRef.current = null;
    router.setParams({ topicId: undefined });
  }, [paramTopicId, router]);

  const outcome = linkedTopicId === null ? null : resolveTopicLink(linkedTopicId, options);
  useEffect(() => {
    if (outcome === null || outcome.kind === 'wait') return;
    const applied = `${outcome.topicId}:${outcome.kind}`;
    if (appliedRef.current === applied) return;
    appliedRef.current = applied;
    if (outcome.kind === 'choose') choose(outcome.topicId);
    else if (choice !== ALL_TOPICS) choose(ALL_TOPICS);
  }, [outcome, choice, choose]);

  const chooseTopic = useCallback(
    (next: string) => {
      setLinkedTopicId(null);
      choose(next);
    },
    [choose],
  );

  return { noExamTopicId: outcome?.kind === 'noFinishedExam' ? outcome.topicId : null, chooseTopic };
}
