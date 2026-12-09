import React from 'react';
import { describeStatusCard } from '../examDetailText';
import type { StatusCard } from '../examDetailView';
import { openAttemptResults } from '../openAttemptResults';
import { ExamLastAttemptCard } from './ExamLastAttemptCard';
import { ExamStateCard } from './ExamStateCard';
import { ExamWaitingCard } from './ExamWaitingCard';

type Props = {
  card: StatusCard;
  /** A charge started here is running. */
  isChargeBusy: boolean;
};

/** The card at the top: the footer says what to do, this says why. Which look depends on the latest attempt. */
export function ExamStatusCard({ card, isChargeBusy }: Props) {
  if (card.kind === 'charging') {
    return <ExamWaitingCard isBusy={isChargeBusy} />;
  }
  const text = describeStatusCard(card);
  if (card.kind === 'finished') return <ExamLastAttemptCard text={text} onOpen={() => openAttemptResults(card.attemptId)} />;
  return <ExamStateCard text={text} />;
}
