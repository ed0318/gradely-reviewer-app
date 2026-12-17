import { describe, expect, it } from 'vitest';
import { findTemplate, listTemplatesForLevel, listTemplatesOfLevel } from '../templateCatalog';
import { findTemplateLevel } from '../templateIds';
import type { TemplateLevel } from '../templateTypes';

const LEVELS: TemplateLevel[] = ['elementary', 'high_school', 'college', 'board_exam'];
/** The launch set (spec D-C7): 13 templates of 60 questions. */
const TEMPLATES_PER_LEVEL: Record<TemplateLevel, number> = { elementary: 4, high_school: 4, college: 3, board_exam: 2 };

describe('the bundled templates', () => {
  it('has the launch set of templates per level, ids that name their level, and 15 to 100 questions each', () => {
    for (const level of LEVELS) {
      const templates = listTemplatesOfLevel(level);
      expect(templates).toHaveLength(TEMPLATES_PER_LEVEL[level]);
      for (const template of templates) {
        expect(findTemplateLevel(template.id)).toBe(level);
        expect(template.items.length).toBeGreaterThanOrEqual(15);
        expect(template.items.length).toBeLessThanOrEqual(100);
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
  });

  it('lists the person\'s level only, nothing for Other, and finds a template by id', () => {
    expect(listTemplatesForLevel('college', null).every((template) => template.level === 'college')).toBe(true);
    expect(listTemplatesForLevel('other', null)).toEqual([]);
    expect(listTemplatesForLevel('board_exam', 'nursing' as never)).toEqual([]);
    expect(findTemplate('el-mathematics')?.items.length).toBeGreaterThan(0);
    expect(findTemplate('zz-unknown')).toBeNull();
  });
});
