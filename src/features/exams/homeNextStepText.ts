import type { IconName } from '@/components/Icon';
import type { HomeNextStep } from '@/features/account/pickHomeNextStep';
import { formatScheduledAt } from './formatExam';
import { formatManilaClock, formatManilaShortDay } from '@/lib/formatManilaTime';

/** The words of Home's Next step card (copy: docs/specs/reviewer-redesign.md, "Copy (Phase 1)", key prefix `home.next`). */
export type NextStepWords = { icon: IconName; eyebrow: string; title: string; button: string; accessibilityLabel: string };

const countItems = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

export function describeNextStep(step: HomeNextStep): NextStepWords {
  switch (step.kind) {
    case 'exam': {
      const { upNext } = step;
      const title = `${upNext.examName} · ${countItems(upNext.itemCount)}`;
      const spokenTitle = `${upNext.examName}, ${countItems(upNext.itemCount)}`;
      if (upNext.status === 'in_progress') {
        return { icon: 'event', eyebrow: 'IN PROGRESS', title, button: 'Continue', accessibilityLabel: `In progress: ${spokenTitle}. Continue.` };
      }
      if (upNext.status === 'ready') {
        return { icon: 'event', eyebrow: 'READY TO START', title, button: 'Start', accessibilityLabel: `Ready to start: ${spokenTitle}. Start.` };
      }
      return {
        icon: 'event',
        eyebrow: `UP NEXT · ${formatScheduledAt(upNext.scheduledAt).toUpperCase()}`,
        title,
        button: 'Start',
        accessibilityLabel: `Up next, ${upNext.scheduledAt === null ? 'not scheduled' : `${formatManilaShortDay(upNext.scheduledAt)}, ${formatManilaClock(upNext.scheduledAt)}`}: ${spokenTitle}. Start.`,
      };
    }
    case 'firstTopic':
      return { icon: 'add', eyebrow: 'YOUR FIRST STEP', title: 'Make a topic. It is free.', button: 'New topic', accessibilityLabel: 'Your first step: make a topic. It is free. New topic.' };
    case 'addQuestions': {
      const title = `${step.topicTitle} has no questions yet`;
      return { icon: 'topics', eyebrow: 'ADD QUESTIONS', title, button: 'Open', accessibilityLabel: `Add questions: ${title}. Open.` };
    }
    case 'newExam':
      return {
        icon: 'exam',
        eyebrow: 'NEXT STEP',
        title: `New exam from ${step.topicTitle} · ${countItems(step.itemCount)}`,
        button: 'New exam',
        accessibilityLabel: `Next step: new exam from ${step.topicTitle}, ${countItems(step.itemCount)}. New exam.`,
      };
  }
}
