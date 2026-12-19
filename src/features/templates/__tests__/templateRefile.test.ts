import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEGACY_TEMPLATE_IDS } from '../legacyTemplateIds';
import { toSubjectKey } from '../subjectKeys';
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

describe('the re-filed templates (spec C7)', () => {
  it('holds every one of the 780 old items in exactly one topic, with text, choices and answers unchanged', () => {
    const oldItems = new Map(legacyTemplates.flatMap((template) => template.items).map((item) => [item.id, item]));
    expect(legacyTemplates).toHaveLength(13);
    expect(oldItems.size).toBe(780);

    const newItems = (['elementary', 'high_school', 'college', 'board_exam'] as const).flatMap((level) => listTemplatesOfLevel(level).flatMap((template) => template.items));
    expect(newItems).toHaveLength(780);

    // Each old item's body (everything but its id) is found once among the new ones, and nothing else is there.
    const bodies = new Map<string, number>();
    for (const item of newItems) bodies.set(JSON.stringify(withoutId(item)), (bodies.get(JSON.stringify(withoutId(item))) ?? 0) + 1);
    for (const item of oldItems.values()) expect(bodies.get(JSON.stringify(withoutId(item))), item.id).toBe(1);
    expect(bodies.size).toBe(780);
  });

  it('follows the copywriter\'s map: topic, title, order, grades and size, with items in the old order', () => {
    for (const entry of topicMap.templates) {
      const legacy = legacyTemplates.find((template) => template.id === entry.legacyId);
      expect(legacy, entry.legacyId).toBeDefined();
      for (const topic of entry.topics) {
        const template = findTemplate(topic.id);
        expect(template, topic.id).not.toBeNull();
        expect(template).toMatchObject({ level: entry.level, board: entry.board, subject: entry.subject, subjectKey: entry.subjectKey, title: topic.title, order: topic.order, grades: topic.grades });
        expect(template?.items).toHaveLength(topic.itemCount);
        const expectedOrder = (legacy?.items ?? []).filter((item) => topic.tags.includes(item.competency));
        expect(template?.items.map(withoutId)).toEqual(expectedOrder.map(withoutId));
      }
    }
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
