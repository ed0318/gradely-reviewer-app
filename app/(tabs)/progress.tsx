import React from 'react';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ProgressView } from '@/features/progress/components/ProgressView';

/**
 * Progress: TODAY (study goals), RECENT SCORES and WEAK SPOTS across all your exams, or one topic. Scores for one exam
 * live on that exam's detail, on the Exams tab. Everything is read from the phone, so it works offline. Retakes live
 * on Results. The Topic screen opens it with a `topicId` param (see `useProgressTopicLink`).
 */
export default function ProgressScreen() {
  return (
    <Screen>
      <ScreenHeader eyebrow="PROGRESS" title="Progress" />
      <ProgressView />
    </Screen>
  );
}
