import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEGACY_TEMPLATE_IDS } from '../legacyTemplateIds';
import { toSubjectKey } from '../subjectKeys';
import { parseGradeSpan } from '../gradeRanges';
import { findTemplate, listTemplatesOfLevel } from '../templateCatalog';
import type { BoardExam, TemplateItem, TemplateLevel } from '../templateTypes';

const SCRIPTS = fileURLToPath(new URL('../../../../scripts', import.meta.url));
const readScriptJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(SCRIPTS, ...parts), 'utf8')) as T;

type LegacyTemplate = { id: string; items: TemplateItem[] };
type MapTopic = { id: string; order: number; title: string; grades: string | null; itemCount: number; topUp: number; tags: string[] };
type MapEntry = { legacyId: string; file: string; level: TemplateLevel; board: BoardExam | null; subject: string; subjectKey: string; topics: MapTopic[] };
type TopicMap = { legacyTemplateIds: string[]; templates: MapEntry[] };

const topicMap = readScriptJson<TopicMap>('template-topic-map.json');
const legacyFiles = ['elementary.json', 'high_school.json', 'college.json', 'board_exam.json'];
const legacyTemplates = legacyFiles.flatMap((file) => readScriptJson<LegacyTemplate[]>('legacy-templates', file));

const withoutId = ({ id: _id, ...rest }: TemplateItem) => rest;

// Legacy items corrected on purpose after the 20 Dec web fact-check (and its optional rewordings): new content id -> legacy id.
// Only these may differ from scripts/legacy-templates; each must still differ (so the list can't go stale).
const CORRECTED_AFTER_FACT_CHECK = new Map<string, string>([
  ['el-filipino-parts-of-speech-0012', 'el-filipino-0012'],
  ['el-filipino-parts-of-speech-0014', 'el-filipino-0014'],
  ['el-filipino-parts-of-speech-0023', 'el-filipino-0038'],
  ['el-mathematics-fractions-and-percent-0001', 'el-mathematics-0014'],
  ['el-science-earth-and-ecosystems-0015', 'el-science-0058'],
  ['hs-english-grammar-and-usage-0002', 'hs-english-0002'],
  ['hs-english-literature-0001', 'hs-english-0015'],
  ['hs-science-living-things-0006', 'hs-science-0011'],
  ['hs-science-matter-and-chemistry-0011', 'hs-science-0056'],
  ['hs-science-matter-and-chemistry-0012', 'hs-science-0057'],
]);
const correctedLegacyIds = new Set(CORRECTED_AFTER_FACT_CHECK.values());

describe('the re-filed templates (spec C7)', () => {
  it('still holds every one of the 780 old items in exactly one topic, with text, choices and answers unchanged except the fact-check corrections', () => {
    const oldItems = new Map(legacyTemplates.flatMap((template) => template.items).map((item) => [item.id, item]));
    expect(legacyTemplates).toHaveLength(13);
    expect(oldItems.size).toBe(780);

    const newItems = (['elementary', 'high_school', 'college', 'board_exam'] as const).flatMap((level) => listTemplatesOfLevel(level).flatMap((template) => template.items));
    // More topics were written since (2,759 questions), so the new set is larger than the old one.
    expect(newItems.length).toBeGreaterThanOrEqual(780);

    // Each old item's body (everything but its id) is found once among the new ones.
    const bodies = new Map<string, number>();
    for (const item of newItems) bodies.set(JSON.stringify(withoutId(item)), (bodies.get(JSON.stringify(withoutId(item))) ?? 0) + 1);
    // The corrected ones are legacy items, and their old (wrong) wording is gone from the new set.
    for (const legacyId of correctedLegacyIds) expect(oldItems.has(legacyId), legacyId).toBe(true);
    for (const item of oldItems.values()) {
      expect(bodies.get(JSON.stringify(withoutId(item))), item.id).toBe(correctedLegacyIds.has(item.id) ? undefined : 1);
    }
  });

  it('follows the copywriter\'s map: topic, title, order, grades and size, with items in the old order', () => {
    const correctedSeen = new Set<string>();
    for (const entry of topicMap.templates) {
      const legacy = legacyTemplates.find((template) => template.id === entry.legacyId);
      expect(legacy, entry.legacyId).toBeDefined();
      for (const topic of entry.topics) {
        const template = findTemplate(topic.id);
        expect(template, topic.id).not.toBeNull();
        expect(template).toMatchObject({ level: entry.level, board: entry.board, subject: entry.subject, subjectKey: entry.subjectKey, title: topic.title, order: topic.order, grades: parseGradeSpan(topic.grades) });
        expect(template?.items).toHaveLength(topic.itemCount);
        const expectedOrder = (legacy?.items ?? []).filter((item) => topic.tags.includes(item.competency));
        expect(template?.items).toHaveLength(expectedOrder.length);
        (template?.items ?? []).forEach((item, index) => {
          const old = expectedOrder[index];
          const correctedFrom = CORRECTED_AFTER_FACT_CHECK.get(item.id);
          if (correctedFrom === undefined) {
            expect(withoutId(item), item.id).toEqual(withoutId(old));
            return;
          }
          correctedSeen.add(item.id);
          expect(old.id, item.id).toBe(correctedFrom);
          expect({ type: item.type, competency: item.competency }, item.id).toEqual({ type: old.type, competency: old.competency });
          expect(withoutId(item), `${item.id} should differ from ${old.id}`).not.toEqual(withoutId(old));
        });
      }
    }
    expect([...correctedSeen].sort()).toEqual([...CORRECTED_AFTER_FACT_CHECK.keys()].sort());
  });

  it('gives every subject key in the map exactly what toSubjectKey gives, and freezes the same legacy ids', () => {
    for (const entry of topicMap.templates) expect(entry.subjectKey).toBe(toSubjectKey(entry.level, entry.subject, entry.board));
    expect(entry('Mathematics in the Modern World').subjectKey).toBe('co-mathematics-in-the-modern-world');
    expect([...LEGACY_TEMPLATE_IDS]).toEqual(topicMap.legacyTemplateIds);
    expect(topicMap.templates.map((mapEntry) => mapEntry.legacyId)).toEqual(topicMap.legacyTemplateIds);
  });
});

function entry(subject: string): MapEntry {
  const found = topicMap.templates.find((mapEntry) => mapEntry.subject === subject);
  if (!found) throw new Error(`No ${subject} in the map`);
  return found;
}
