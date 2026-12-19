import { describe, expect, it } from 'vitest';
import { LEVEL_SUBJECTS } from '../levelSubjects';
import { LEGACY_TEMPLATE_IDS } from '../legacyTemplateIds';
import { toSubjectKey } from '../subjectKeys';
import { findSubject, findTemplate, listSubjectsForLevel, listTemplatesOfLevel, listTopicsOfSubject } from '../templateCatalog';
import { findTemplateLevel, TEMPLATE_ID_PREFIX } from '../templateIds';
import type { TemplateLevel } from '../templateTypes';

const LEVELS: TemplateLevel[] = ['elementary', 'high_school', 'college', 'board_exam'];
/** The Phase 1 content (spec D9, D10): 13 subjects with 3 topics each, 780 items re-filed. */
const TOPICS_PER_LEVEL: Record<TemplateLevel, number> = { elementary: 12, high_school: 12, college: 9, board_exam: 6 };
const MAX_TOPIC_ID_LENGTH = 59;

describe('the bundled topic templates', () => {
  it('has the Phase 1 topics per level, ids that name their level, and 15 to 30 questions each', () => {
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
        expect(LEVEL_SUBJECTS[level], template.id).toContain(template.subject);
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
    expect(seen.size).toBe(780);
  });

  it('finds a topic by id, and no longer finds an old 60-item template id', () => {
    expect(findTemplate('hs-mathematics-sets-numbers-and-algebra')).toBeNull();
    const first = listTopicsOfSubject('hs-mathematics')[0];
    expect(findTemplate(first.id)?.items.length).toBe(first.itemCount);
    for (const legacyId of LEGACY_TEMPLATE_IDS) expect(findTemplate(legacyId), legacyId).toBeNull();
    expect(findTemplate('zz-unknown')).toBeNull();
  });
});

describe('the subjects of a level', () => {
  it('lists every subject of the level in gradely-app order, with its topics and questions', () => {
    for (const level of ['elementary', 'high_school', 'college'] as const) {
      const subjects = listSubjectsForLevel(level, null);
      expect(subjects.map((subject) => subject.subject)).toEqual([...LEVEL_SUBJECTS[level]]);
      for (const subject of subjects) {
        const topics = listTopicsOfSubject(subject.subjectKey);
        expect(subject.topicCount).toBe(topics.length);
        expect(subject.itemCount).toBe(topics.reduce((sum, topic) => sum + topic.itemCount, 0));
      }
    }
  });

  it('shows 31 subjects across the levels: 13 with 3 or more topics and 18 coming soon', () => {
    const all = [
      ...listSubjectsForLevel('elementary', null),
      ...listSubjectsForLevel('high_school', null),
      ...listSubjectsForLevel('college', null),
      ...listSubjectsForLevel('board_exam', 'let'),
    ];
    expect(all).toHaveLength(31);
    const ready = all.filter((subject) => subject.topicCount > 0);
    expect(ready).toHaveLength(13);
    for (const subject of ready) expect(subject.topicCount).toBeGreaterThanOrEqual(3);
    expect(all.filter((subject) => subject.topicCount === 0)).toHaveLength(18);
  });

  it('counts the High School subjects the way the screen reads them', () => {
    const subjects = listSubjectsForLevel('high_school', null);
    expect(subjects).toHaveLength(12);
    expect(subjects.filter((subject) => subject.topicCount > 0).map((subject) => subject.subject)).toEqual(['Filipino', 'English', 'Mathematics', 'Science']);
    expect(subjects.find((subject) => subject.subject === 'Mathematics')).toMatchObject({ topicCount: 3, itemCount: 60 });
  });

  it('lists nothing for Other and for a board exam without questions, and LET when no board is chosen', () => {
    expect(listSubjectsForLevel('other', null)).toEqual([]);
    expect(listSubjectsForLevel('board_exam', 'nle')).toEqual([]);
    expect(listSubjectsForLevel('board_exam', 'cse')).toEqual([]);
    expect(listSubjectsForLevel('board_exam', null).map((subject) => subject.subjectKey)).toEqual(['bd-let-general-education', 'bd-let-professional-education']);
    expect(listSubjectsForLevel('board_exam', 'let').every((subject) => subject.topicCount === 3)).toBe(true);
  });

  it('lists a subject\'s topics in order, without questions, and nothing for an unknown key', () => {
    const topics = listTopicsOfSubject('co-mathematics-in-the-modern-world');
    expect(topics.map((topic) => topic.order)).toEqual([1, 2, 3]);
    expect(topics.every((topic) => topic.subject === 'Mathematics in the Modern World')).toBe(true);
    expect(topics[0]).not.toHaveProperty('items');
    expect(listTopicsOfSubject('co-ethics')).toEqual([]);
    expect(listTopicsOfSubject('zz-nothing')).toEqual([]);
  });

  it('finds a subject with or without topics, and nothing for a key the app does not have', () => {
    expect(findSubject('hs-science')).toMatchObject({ subject: 'Science', topicCount: 3 });
    expect(findSubject('hs-araling-panlipunan')).toMatchObject({ subject: 'Araling Panlipunan', topicCount: 0, itemCount: 0 });
    expect(findSubject('bd-let-general-education')).toMatchObject({ subject: 'General Education', topicCount: 3 });
    expect(findSubject('hs-nothing')).toBeNull();
    expect(findSubject('zz-nothing')).toBeNull();
    expect(findSubject('bd-cse-general-education')).toBeNull();
  });
});

describe('the subject keys', () => {
  it('are the plain slug of the subject under the level prefix', () => {
    expect(toSubjectKey('college', 'Mathematics in the Modern World', null)).toBe('co-mathematics-in-the-modern-world');
    expect(toSubjectKey('college', 'Science, Technology and Society', null)).toBe('co-science-technology-and-society');
    expect(toSubjectKey('elementary', 'Edukasyong Pantahanan at Pangkabuhayan', null)).toBe('el-edukasyong-pantahanan-at-pangkabuhayan');
    expect(toSubjectKey('board_exam', 'General Education', 'let')).toBe('bd-let-general-education');
  });

  it('start with their level\'s prefix, for every subject of every level', () => {
    for (const level of LEVELS) {
      for (const subject of LEVEL_SUBJECTS[level]) {
        const key = toSubjectKey(level, subject, level === 'board_exam' ? 'let' : null);
        expect(key.startsWith(TEMPLATE_ID_PREFIX[level])).toBe(true);
        expect(findTemplateLevel(key)).toBe(level);
      }
    }
  });
});
