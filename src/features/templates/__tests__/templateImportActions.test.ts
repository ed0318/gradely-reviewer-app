import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertTopic } from '@/db/repositories/topics';
import { buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase } from '@/db/testing/memoryDatabase';

const state = vi.hoisted(() => ({ database: null as unknown, announced: 0, nextId: 0 }));
vi.mock('@/db/client', () => ({ queueWrite: <T,>(work: (database: unknown) => Promise<T>) => work(state.database) }));
vi.mock('@/features/topics/topicsChangeSignal', () => ({ announceTopicsChanged: () => { state.announced += 1; } }));
vi.mock('@/lib/ids', () => ({ createId: () => `id-${(state.nextId += 1)}` }));

const { importTemplateQuestions } = await import('../templateImportActions');
const { findSubjectTemplates } = await import('../templateCatalog');

const items = () => (findSubjectTemplates('hs-mathematics', null)?.templates ?? []).flatMap((template) => template.items);

beforeEach(async () => {
  const database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic());
  state.database = database;
  state.announced = 0;
  state.nextId = 0;
});

describe('importing template questions', () => {
  it('writes the picked questions and tells the lists to re-read once', async () => {
    expect(await importTemplateQuestions('topic-1', items().slice(0, 7), 5_000)).toEqual({ status: 'imported', count: 7 });
    expect(state.announced).toBe(1);
  });

  it('never tells the lists for a topic that is gone, and writes nothing', async () => {
    expect(await importTemplateQuestions('gone', items().slice(0, 7))).toEqual({ status: 'missing' });
    expect(state.announced).toBe(0);
  });

  it('does not announce when the write fails', async () => {
    const drafts = items().slice(0, 2);
    state.database = { withTransactionAsync: () => Promise.reject(new Error('disk full')) };
    await expect(importTemplateQuestions('topic-1', drafts)).rejects.toThrow('disk full');
    expect(state.announced).toBe(0);
  });
});
