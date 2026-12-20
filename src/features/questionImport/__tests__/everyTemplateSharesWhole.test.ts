import { describe, expect, it } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import { buildQuestionContentKey } from '@/lib/questionContentKey';
import { listSubjectsWithTemplates, findSubjectTemplates } from '@/features/templates/templateCatalog';
import { buildTemplateItemKey, toQuestionDraft } from '@/features/templates/templateQuestions';
import type { BoardExam, TemplateLevel } from '@/features/templates/templateTypes';
import { planExcelImport } from '../importPlan';
import { parseQuestionFile } from '../questionSheet';
import { buildTopicWorkbook } from '../questionSheetWriter';
import { toTopicQuestions } from '../toTopicQuestions';

/**
 * QA, Addendum C (AC21) for every bundled question, not one subject: a choice that looks like a number, a date, TRUE, a letter or a
 * formula is where a trip through Excel would change it. Each subject is exported as a topic and read back as the other phone reads it.
 */
const LISTS: Array<[TemplateLevel, BoardExam | null]> = [['elementary', null], ['high_school', null], ['college', null], ['board_exam', 'let'], ['board_exam', 'cse'], ['board_exam', 'nle'], ['board_exam', 'cpale']];
const subjectKeys = LISTS.flatMap(([level, board]) => listSubjectsWithTemplates(level, board).map((subject) => subject.subjectKey));

let nextId = 0;
const makeId = () => `id-${(nextId += 1)}`;
const answerOf = (question: TopicQuestion) => (question.type === 'multiple' ? question.choices.find((choice) => choice.isCorrect)?.choiceText : question.type === 'truefalse' ? question.answerIsTrue : null);

describe('every template question through Excel and back', () => {
  it('covers every subject of every level and board', () => expect(subjectKeys).toHaveLength(46));

  it.each(subjectKeys)('%s arrives with the same questions, choices and correct answers, all "already in"', (subjectKey) => {
    const items = (findSubjectTemplates(subjectKey)?.templates ?? []).flatMap((template) => template.items);
    expect(items.length).toBeGreaterThan(0);
    const questions = items.map((item) => toQuestionDraft(item, 'topic-a', makeId));
    const parsed = parseQuestionFile(buildTopicWorkbook({ questions, directions: [] }));
    expect(parsed.issues).toEqual([]);
    const received = toTopicQuestions(parsed.questions, 'topic-b', makeId);
    expect(received.map(buildQuestionContentKey)).toEqual(items.map(buildTemplateItemKey));
    expect(received.map(answerOf)).toEqual(questions.map(answerOf));
    expect(planExcelImport(parsed, 'topic-b', { keys: new Set(items.map(buildTemplateItemKey)), count: items.length })).toMatchObject({ skippedCount: items.length, landingCount: 0 });
  });
});
