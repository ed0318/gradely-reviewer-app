import type { EducationLevel } from '@/api/educationLevel';
import { LEVEL_LABELS } from '@/features/educationLevel/levelLabels';
import { describeQuestions } from '@/features/questionImport/importMessages';
import { describeHideSet, describeSetLineWithGrades, describeShowSet, TEMPLATE_IMPORT_WORDS } from './templateImportWords';

/** The words of Settings → From Gradely → Question templates (read-only browse). Strings live here, not in the screens. */
const HOW_TO_ADD = 'open a topic and tap Import from templates.';

export const TEMPLATE_BROWSE_WORDS = {
  row: { label: 'Question templates', hint: 'Practice questions for your level', summary: 'Tour and question templates' },
  subjects: {
    ...TEMPLATE_IMPORT_WORDS.subjects,
    backLabel: 'Settings',
    title: 'Question templates',
    line: `Practice questions written by Gradely. To add some, ${HOW_TO_ADD}`,
  },
  subject: {
    backLabel: TEMPLATE_IMPORT_WORDS.questions.backLabel,
    line: `Read only. To add these, ${HOW_TO_ADD}`,
    unknownTitle: TEMPLATE_IMPORT_WORDS.questions.unknownTitle,
    unknownSubtitle: TEMPLATE_IMPORT_WORDS.questions.unknownSubtitle,
    noGradeSetsSubtitle: TEMPLATE_IMPORT_WORDS.questions.noGradeSetsSubtitle,
    noGradeSetsAction: TEMPLATE_IMPORT_WORDS.questions.noGradeSetsAction,
    noGradeSetsActionHint: TEMPLATE_IMPORT_WORDS.questions.noGradeSetsActionHint,
  },
} as const;

/** Spoken label of one choice: "Choice B, text" or "Choice B, text, correct answer". */
export const describeChoiceLabel = (letter: string, text: string, isCorrect: boolean): string => `Choice ${letter}, ${text}${isCorrect ? ', correct answer' : ''}`;

/** The true or false line in two parts, so the value can be drawn in its own face. */
export const describeTrueFalseParts = (isTrue: boolean): { lead: string; value: string } => ({ lead: 'Answer: ', value: isTrue ? 'True' : 'False' });

/** The true or false line, shown and spoken: "Answer: True". */
export const describeTrueFalseAnswer = (isTrue: boolean): string => {
  const { lead, value } = describeTrueFalseParts(isTrue);
  return `${lead}${value}`;
};

/** Spoken label of the question text: "Question 3, text". */
export const describeQuestionLabel = (number: number, text: string): string => `Question ${number}, ${text}`;

/** A set row opens or closes its questions; the count and grades stay in the label because a label replaces the visible words. */
export function describeBrowseSetLabel(title: string, questionCount: number, isExpanded: boolean, gradesText: string | null): string {
  const label = `${isExpanded ? describeHideSet(title) : describeShowSet(title)}, ${describeQuestions(questionCount)}`;
  return gradesText === null ? label : `${label}, ${gradesText}`;
}

/** A browse set row's count line: "20 questions · Grade 5". */
export const describeBrowseSetCount = (questionCount: number, gradesText: string | null): string => describeSetLineWithGrades(describeQuestions(questionCount), gradesText);

/** The header's eyebrow: the level's name, or "FROM GRADELY" while the account has no level. */
export const describeBrowseEyebrow = (level: EducationLevel | null): string => (level === null ? 'FROM GRADELY' : LEVEL_LABELS[level].toUpperCase());
