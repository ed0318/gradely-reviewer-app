/**
 * How many questions an exam from a template topic has (D-C9): the person picks 15 to 50, and the questions are
 * drawn at random from the topic. A topic with fewer than 15 questions to draw from makes an exam of all of them.
 * An exam from the person's own topic is not counted here: it takes every question, up to the 100 an exam holds.
 */
export const TEMPLATE_EXAM_MIN_ITEMS = 15;
export const TEMPLATE_EXAM_MAX_ITEMS = 50;
export const TEMPLATE_EXAM_DEFAULT_ITEMS = 20;

export type TemplateExamBounds = {
  /** Fewest the stepper offers. Equals `max` when there is no choice to make. */
  min: number;
  /** Most the stepper offers: 50, or what the topic has when that is less. */
  max: number;
  /** True when fewer than 15 questions are available, so the exam is all of them and nothing is picked. */
  isAll: boolean;
};

/** The stepper's range for a pool of `availableCount` questions. */
export function findTemplateExamBounds(availableCount: number): TemplateExamBounds {
  const available = Math.max(0, Math.floor(availableCount));
  if (available < TEMPLATE_EXAM_MIN_ITEMS) return { min: available, max: available, isAll: true };
  return { min: TEMPLATE_EXAM_MIN_ITEMS, max: Math.min(TEMPLATE_EXAM_MAX_ITEMS, available), isAll: false };
}

/** The count to use for what was asked: kept inside the range, whole, and all of a small pool. Zero for an empty pool. */
export function clampTemplateExamCount(requested: number, availableCount: number): number {
  const { min, max } = findTemplateExamBounds(availableCount);
  if (!Number.isFinite(requested)) return Math.min(TEMPLATE_EXAM_DEFAULT_ITEMS, max);
  return Math.min(max, Math.max(min, Math.floor(requested)));
}
