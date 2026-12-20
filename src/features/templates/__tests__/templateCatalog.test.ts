import { describe, expect, it } from 'vitest';
import { LEVEL_SUBJECTS, listSubjectDefinitions } from '../levelSubjects';
import { LEGACY_TEMPLATE_IDS } from '../legacyTemplateIds';
import { toSubjectKey } from '../subjectKeys';
import { buildTemplateItemKey } from '../templateQuestions';
import { findSubjectTemplates, findTemplate, listSubjectsWithTemplates, listTemplatesOfLevel } from '../templateCatalog';
import { findTemplateLevel, TEMPLATE_ID_PREFIX } from '../templateIds';
import type { BoardExam, TemplateLevel } from '../templateTypes';

const LEVELS: TemplateLevel[] = ['elementary', 'high_school', 'college', 'board_exam'];
/** The content as merged 20 Dec: 138 topics of 20 questions, less 1 unconfirmed CPA question removed after the web check (AFAR partnerships now has 19): 2,759 in all. */
const TOPICS_PER_LEVEL: Record<TemplateLevel, number> = { elementary: 24, high_school: 36, college: 27, board_exam: 51 };
const MAX_TOPIC_ID_LENGTH = 59;
const BOARDS: BoardExam[] = ['let', 'cse', 'nle', 'cpale'];

describe('the bundled topic templates', () => {
  it('has its topics per level, ids that name their level, and 15 to 30 questions each', () => {
    for (const level of LEVELS) {
      const templates = listTemplatesOfLevel(level);
      expect(templates).toHaveLength(TOPICS_PER_LEVEL[level]);
      for (const template of templates) {
        expect(findTemplateLevel(template.id)).toBe(level);
        expect(template.level).toBe(level);
        expect(template.items.length).toBeGreaterThanOrEqual(15);
        expect(template.items.length).toBeLessThanOrEqual(30);
      }
    }
  });

  it('gives every topic a valid subject, a matching subject key, a unique id within 59 characters and no legacy id', () => {
    const seenIds = new Set<string>();
    const seenOrders = new Set<string>();
    for (const level of LEVELS) {
      for (const template of listTemplatesOfLevel(level)) {
        expect(listSubjectDefinitions(level, template.board).map((subject) => subject.name), template.id).toContain(template.subject);
        expect(template.subjectKey).toBe(toSubjectKey(level, template.subject, template.board));
        expect(template.id.startsWith(`${template.subjectKey}-`)).toBe(true);
        expect(template.id.length).toBeLessThanOrEqual(MAX_TOPIC_ID_LENGTH);
        expect(LEGACY_TEMPLATE_IDS).not.toContain(template.id);
        expect(seenIds.has(template.id)).toBe(false);
        seenIds.add(template.id);
        const orderKey = `${template.subjectKey} ${template.order}`;
        expect(seenOrders.has(orderKey), orderKey).toBe(false);
        seenOrders.add(orderKey);
        expect(template.board === null).toBe(level !== 'board_exam');
      }
    }
  });

  it('numbers items from 0001 under the topic id, and every item id fits the database column (64 characters)', () => {
    for (const level of LEVELS) {
      for (const template of listTemplatesOfLevel(level)) {
        template.items.forEach((item, index) => {
          expect(item.id).toBe(`${template.id}-${String(index + 1).padStart(4, '0')}`);
          expect(item.id.length).toBeLessThanOrEqual(64);
        });
      }
    }
  });

  it('gives every item a unique id and exactly one right answer among four distinct choices', () => {
    const seen = new Set<string>();
    for (const level of LEVELS) {
      for (const template of listTemplatesOfLevel(level)) {
        for (const item of template.items) {
          expect(seen.has(item.id)).toBe(false);
          seen.add(item.id);
          if (item.type === 'multiple') {
            expect(item.choices).toHaveLength(4);
            expect(item.choices?.filter((choice) => choice.isCorrect)).toHaveLength(1);
            expect(new Set(item.choices?.map((choice) => choice.text)).size).toBe(4);
          } else {
            expect(typeof item.answerIsTrue).toBe('boolean');
          }
        }
      }
    }
    expect(seen.size).toBe(2759);
  });

  it('finds a topic by id, and no longer finds an old 60-item template id', () => {
    expect(findTemplate('hs-mathematics-sets-numbers-and-algebra')).toBeNull();
    const first = listTemplatesOfLevel('high_school')[0];
    expect(findTemplate(first.id)?.items).toHaveLength(first.items.length);
    for (const legacyId of LEGACY_TEMPLATE_IDS) expect(findTemplate(legacyId), legacyId).toBeNull();
    expect(findTemplate('zz-unknown')).toBeNull();
  });
});

describe('the template questions by content', () => {
  it('are unique within their subject, so no two can be mistaken for one already in the topic', () => {
    for (const level of LEVELS) {
      const bySubject = new Map<string, Set<string>>();
      for (const template of listTemplatesOfLevel(level)) {
        const seen = bySubject.get(template.subjectKey) ?? new Set<string>();
        for (const item of template.items) {
          const key = buildTemplateItemKey(item);
          expect(seen.has(key), item.id).toBe(false);
          seen.add(key);
        }
        bySubject.set(template.subjectKey, seen);
      }
    }
  });
});

describe('the subject keys', () => {
  it('are the plain slug of the subject under the level prefix', () => {
    expect(toSubjectKey('college', 'Mathematics in the Modern World', null)).toBe('co-mathematics-in-the-modern-world');
    expect(toSubjectKey('college', 'Science, Technology and Society', null)).toBe('co-science-technology-and-society');
    expect(toSubjectKey('elementary', 'Edukasyong Pantahanan at Pangkabuhayan', null)).toBe('el-edukasyong-pantahanan-at-pangkabuhayan');
    expect(toSubjectKey('board_exam', 'General Education', 'let')).toBe('bd-let-general-education');
  });

  it('use the short slug a board subject names, and never change an existing key', () => {
    expect(toSubjectKey('board_exam', 'Financial Accounting and Reporting', 'cpale')).toBe('bd-cpale-far');
    expect(toSubjectKey('board_exam', 'Advanced Financial Accounting and Reporting', 'cpale')).toBe('bd-cpale-afar');
    expect(toSubjectKey('board_exam', 'Regulatory Framework for Business Transactions', 'cpale')).toBe('bd-cpale-rfbt');
    expect(toSubjectKey('board_exam', 'Medical-Surgical Nursing', 'nle')).toBe('bd-nle-medical-surgical-nursing');
    expect(toSubjectKey('board_exam', 'Professional Education', 'let')).toBe('bd-let-professional-education');
  });

  it('start with their level\'s prefix, and leave room in a topic id, for every subject of every level', () => {
    for (const level of LEVELS) {
      const boards: Array<BoardExam | null> = level === 'board_exam' ? BOARDS : [null];
      for (const board of boards) {
        for (const { name } of listSubjectDefinitions(level, board)) {
          const key = toSubjectKey(level, name, board);
          expect(key.startsWith(TEMPLATE_ID_PREFIX[level])).toBe(true);
          expect(findTemplateLevel(key)).toBe(level);
          // A topic id adds a hyphen and a short slug: at least 15 characters must be left under the 59 cap.
          expect(key.length, key).toBeLessThanOrEqual(MAX_TOPIC_ID_LENGTH - 15);
        }
      }
    }
  });
});

describe('the subjects a student can import from', () => {
  it('are the level subjects that have sets, in the app order, with their set and question counts', () => {
    const expected: Record<'elementary' | 'high_school' | 'college', number> = { elementary: 8, high_school: 12, college: 9 };
    for (const level of ['elementary', 'high_school', 'college'] as const) {
      const subjects = listSubjectsWithTemplates(level, null);
      expect(subjects).toHaveLength(expected[level]);
      const names = LEVEL_SUBJECTS[level];
      const places = subjects.map((entry) => names.indexOf(entry.subject));
      expect(places).toEqual([...places].sort((a, b) => a - b));
      expect(subjects.reduce((total, entry) => total + entry.setCount, 0)).toBe(listTemplatesOfLevel(level).length);
      for (const entry of subjects) {
        expect(entry.subjectKey).toBe(toSubjectKey(level, entry.subject, null));
        expect(entry.questionCount).toBe(findSubjectTemplates(entry.subjectKey)?.templates.reduce((total, template) => total + template.items.length, 0));
      }
    }
  });

  it('are the chosen board for Board exam: LET 2, CSE 4, Nursing 5, CPA 6, and none without a board', () => {
    const expected: Record<BoardExam, number> = { let: 2, cse: 4, nle: 5, cpale: 6 };
    for (const board of BOARDS) {
      const subjects = listSubjectsWithTemplates('board_exam', board);
      expect(subjects).toHaveLength(expected[board]);
      expect(subjects.map((entry) => entry.subject)).toEqual(listSubjectDefinitions('board_exam', board).map((entry) => entry.name));
      expect(subjects.every((entry) => entry.subjectKey.startsWith(`bd-${board}-`))).toBe(true);
    }
    expect(listSubjectsWithTemplates('board_exam', null)).toEqual([]);
  });

  it('ignore a board for a school level', () => {
    expect(listSubjectsWithTemplates('college', 'nle')).toEqual(listSubjectsWithTemplates('college', null));
  });

  it('open one subject: its sets by order, and null for an unknown key', () => {
    const [first] = listSubjectsWithTemplates('high_school', null);
    const found = findSubjectTemplates(first.subjectKey);
    expect(found?.subject).toBe(first.subject);
    expect(found?.templates.map((template) => template.order)).toEqual([...(found?.templates.map((template) => template.order) ?? [])].sort((a, b) => a - b));
    expect(found?.templates).toHaveLength(first.setCount);
    expect(findSubjectTemplates('hs-no-such-subject')).toBeNull();
    expect(findSubjectTemplates('zz-unknown')).toBeNull();
    expect(findSubjectTemplates('')).toBeNull();
  });
});
