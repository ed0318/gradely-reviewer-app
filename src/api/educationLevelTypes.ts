/** Pure types and constants of the education level, apart from the request so a feature that only reads them does not load the network client. */

/** What the person is reviewing for. The server's words for it; the board filter (LET, CSE, …) is a list filter and is never sent. */
export const EDUCATION_LEVELS = ['elementary', 'high_school', 'college', 'board_exam', 'other'] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const MAX_OTHER_LEVEL_LENGTH = 60;

