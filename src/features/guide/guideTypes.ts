import type { Href } from 'expo-router';

/** One numbered step of How to use the Reviewer. Every feature is open to everyone, so a step has no plan lock. */
export type GuideStep = {
  title: string;
  /** One line under the title, readable with the step closed. */
  summary: string;
  /** What to do, in order. */
  todo: string[];
  tip?: string;
  /** A normal link to the screen the step is about. It only navigates; it does not start the tour. */
  go?: { label: string; href: Href };
};

export type GuidePart = { label: string; steps: GuideStep[] };
