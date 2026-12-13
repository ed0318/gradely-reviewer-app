/** The first part of every query key. Cross-feature invalidations use these with the second key parts in the spec's key tables. */
export const QUERY_ROOTS = {
  topics: 'topics',
  questions: 'questions',
  exams: 'exams',
  progress: 'progress',
  study: 'study',
  settings: 'settings',
  backup: 'backup',
  points: 'points',
  notices: 'notices',
  local: 'local',
} as const;

export type QueryRoot = (typeof QUERY_ROOTS)[keyof typeof QUERY_ROOTS];
