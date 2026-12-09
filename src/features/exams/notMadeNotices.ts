import { useSyncExternalStore } from 'react';
import { describePoints } from '@/features/points/pointWords';
import { calculateExamCostUnits } from '@/lib/pointUnits';
import type { ChargeOutcome } from './chargeFlow';

/**
 * What the student is told about an exam that was waiting for the internet and
 * then was not made, settled while nobody was looking (the app opened, or Try
 * again on the waiting note). Kept in memory until dismissed; the text is the
 * whole record, since the exam itself is gone.
 */

export type NotMadeNotice = { id: string; text: string };

/** The note for an outcome that dropped or could not confirm a waiting exam. Null for any other outcome. */
export function describeNotMade(examName: string, outcome: ChargeOutcome): string | null {
  switch (outcome.kind) {
    case 'insufficient_points':
      return `${examName} was not made. It now costs ${describePoints(calculateExamCostUnits(outcome.itemCount))}, more than you have. Nothing was charged.`;
    case 'topic_gone':
      return `${examName} was not made. Its topic was deleted. Nothing was charged. Make it again from another topic.`;
    case 'topic_empty':
      return `${examName} was not made. Its topic has no questions left. Nothing was charged. Add questions, then make it again.`;
    case 'unconfirmed':
      return `We could not confirm the charge for ${examName}. Check your points history before you make it again.`;
    default:
      return null;
  }
}

let notices: readonly NotMadeNotice[] = [];
/** Dismissed ones stay dismissed for this run of the app, even if a later retry meets the same problem. */
const dismissedIds = new Set<string>();
const listeners = new Set<() => void>();

function publish(next: readonly NotMadeNotice[]): void {
  notices = next;
  for (const listener of listeners) listener();
}

export function noteNotMade(id: string, text: string): void {
  if (dismissedIds.has(id)) return;
  publish([...notices.filter((notice) => notice.id !== id), { id, text }]);
}

export function dismissNotMade(id: string): void {
  dismissedIds.add(id);
  publish(notices.filter((notice) => notice.id !== id));
}

/** For tests. */
export function resetNotMadeNotices(): void {
  dismissedIds.clear();
  publish([]);
}

export function readNotMadeNotices(): readonly NotMadeNotice[] {
  return notices;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNotMadeNotices(): readonly NotMadeNotice[] {
  return useSyncExternalStore(subscribe, readNotMadeNotices);
}
