import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic, saveSectionDirection } from '@/db/repositories/topics';
import { buildOneOfEachType, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { parseQuestionFile } from '../questionSheet';
import { toImportedQuestions } from '../questionSheetWriter';

const world = vi.hoisted(() => ({
  database: null as unknown,
  isSharingAvailable: true,
  shareError: null as Error | null,
  files: new Map<string, { bytes: Uint8Array | null }>(),
  directories: new Set<string>(),
  shared: [] as Array<{ uri: string; bytes: Uint8Array | null; options: unknown }>,
}));

vi.mock('@/db/client', () => ({ openDatabase: async () => world.database, queueWrite: async () => undefined }));
vi.mock('@/lib/ids', () => ({ createId: () => 'id' }));
vi.mock('@/features/topics/topicsChangeSignal', () => ({ announceTopicsChanged: () => undefined }));
vi.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  Directory: class {
    uri: string;
    constructor(parent: string, name: string) {
      this.uri = `${parent}/${name}`;
    }
    get exists() {
      return world.directories.has(this.uri);
    }
    create() {
      world.directories.add(this.uri);
    }
    delete() {
      world.directories.delete(this.uri);
      for (const uri of [...world.files.keys()]) if (uri.startsWith(`${this.uri}/`)) world.files.delete(uri);
    }
  },
  File: class {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}/${name}`;
    }
    get exists() {
      return world.files.has(this.uri);
    }
    create() {
      world.files.set(this.uri, { bytes: null });
    }
    write(bytes: Uint8Array) {
      world.files.set(this.uri, { bytes });
    }
    delete() {
      world.files.delete(this.uri);
    }
  },
}));
vi.mock('expo-sharing', () => ({
  isAvailableAsync: async () => world.isSharingAvailable,
  shareAsync: async (uri: string, options: unknown) => {
    world.shared.push({ uri, bytes: world.files.get(uri)?.bytes ?? null, options });
    if (world.shareError) throw world.shareError;
  },
}));

const { shareTopicQuestions } = await import('../actions');
const { clearTopicExportFolder } = await import('../topicExportFolder');

const EXPORT_FOLDER = 'file:///cache/topic-exports';

let database: TestDatabase;

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  world.database = database;
  world.isSharingAvailable = true;
  world.shareError = null;
  world.files.clear();
  world.directories.clear();
  world.shared = [];
  await insertTopic(database, buildTopic({ title: 'Math: Ratio / Proportion?' }));
});

const addQuestions = async () => {
  for (const question of buildOneOfEachType()) await insertQuestion(database, question, 1_000);
};

describe('sharing a topic as a spreadsheet', () => {
  it('shares the topic file from the export folder under its cleaned title, and leaves it for the receiving app', async () => {
    await addQuestions();
    await saveSectionDirection(database, 'direction-1', 'topic-1', { questionType: 'multiple', mode: 'custom', text: 'Encircle the letter.' });

    expect(await shareTopicQuestions('topic-1')).toBe('shared');

    expect(world.shared).toHaveLength(1);
    expect(world.shared[0].uri).toBe('file:///cache/topic-exports/Math Ratio Proportion.xlsx');
    expect(world.shared[0].options).toMatchObject({ dialogTitle: 'Math: Ratio / Proportion?', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const parsed = parseQuestionFile(world.shared[0].bytes as Uint8Array);
    expect(parsed.issues).toEqual([]);
    expect(parsed.questions).toEqual(toImportedQuestions(buildOneOfEachType()));
    expect(parsed.directions).toEqual({ multiple: 'Encircle the letter.' });
    expect([...world.files.keys()]).toEqual([world.shared[0].uri]);
  });

  it('exports every question of a long topic, past one page', async () => {
    for (let index = 0; index < 742; index += 1) {
      await insertQuestion(database, { id: `q-${index}`, topicId: 'topic-1', question: `Item ${index + 1}`, point: 1, sortingOrder: index, type: 'identification', answer: 'Yes' }, 1_000);
    }
    expect(await shareTopicQuestions('topic-1')).toBe('shared');
    expect(parseQuestionFile(world.shared[0].bytes as Uint8Array).questions).toHaveLength(742);
  });

  it('says empty when the topic has no questions, and shares nothing', async () => {
    expect(await shareTopicQuestions('topic-1')).toBe('empty');
    expect(world.shared).toEqual([]);
  });

  it('says missing when the topic is gone', async () => {
    expect(await shareTopicQuestions('gone')).toBe('missing');
    expect(world.shared).toEqual([]);
  });

  it('says unavailable when the phone cannot share files, and writes nothing', async () => {
    await addQuestions();
    world.isSharingAvailable = false;
    expect(await shareTopicQuestions('topic-1')).toBe('unavailable');
    expect(world.files.size).toBe(0);
  });

  it('throws when sharing fails', async () => {
    await addQuestions();
    world.shareError = new Error('no share');
    await expect(shareTopicQuestions('topic-1')).rejects.toThrow('no share');
  });

  it('empties the export folder at the start of each export, so only the newest file is kept', async () => {
    await addQuestions();
    world.directories.add(EXPORT_FOLDER);
    world.files.set(`${EXPORT_FOLDER}/Old topic.xlsx`, { bytes: new Uint8Array([1]) });
    world.files.set('file:///cache/unrelated.tmp', { bytes: new Uint8Array([2]) });

    expect(await shareTopicQuestions('topic-1')).toBe('shared');

    expect([...world.files.keys()].sort()).toEqual([world.shared[0].uri, 'file:///cache/unrelated.tmp'].sort());
  });

  it('replaces a file of the same name left by an earlier export', async () => {
    await addQuestions();
    world.directories.add(EXPORT_FOLDER);
    world.files.set(`${EXPORT_FOLDER}/Math Ratio Proportion.xlsx`, { bytes: new Uint8Array([1]) });
    expect(await shareTopicQuestions('topic-1')).toBe('shared');
    expect(parseQuestionFile(world.shared[0].bytes as Uint8Array).questions).toHaveLength(4);
  });
});

describe('clearing exports when the app starts', () => {
  it('removes the export folder and what is in it, and nothing else in the cache', () => {
    world.directories.add(EXPORT_FOLDER);
    world.files.set(`${EXPORT_FOLDER}/Earlier.xlsx`, { bytes: new Uint8Array([1]) });
    world.files.set('file:///cache/other.tmp', { bytes: new Uint8Array([2]) });

    clearTopicExportFolder();

    expect([...world.files.keys()]).toEqual(['file:///cache/other.tmp']);
    expect(world.directories.has(EXPORT_FOLDER)).toBe(false);
  });

  it('does nothing when there is no export folder', () => {
    expect(() => clearTopicExportFolder()).not.toThrow();
  });
});
