import { NEXT_QUESTION_SWAP_PARAM } from './nextQuestionPlan';

/** How the question screen enters: it slides in from the topic, but the swap to the next question (Next question) must not slide on every question. */
export const questionScreenAnimation = (params: { swap?: unknown } | undefined): 'none' | 'slide_from_right' =>
  params?.swap === NEXT_QUESTION_SWAP_PARAM ? 'none' : 'slide_from_right';
