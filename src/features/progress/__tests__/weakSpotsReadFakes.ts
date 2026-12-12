import type { Mock } from 'vitest';
import type { WeakSpotsJudgedItem, WeakSpotsTopicMenu, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { WEAK_SPOTS_WINDOW, type AttemptContent } from '../weakSpots';

/**
 * Test-only: the three Weak spots reads (`loadWeakSpotsMenu`, `loadWeakSpotsWindow`, `loadWeakSpotsItems`) answered
 * from a list of attempts held in memory, the way the SQL answers them (see `weakSpotsReads.ts`): the menu groups
 * the attempts of topics that still have a title, the window is the newest 30 of a topic or of everything, and the
 * items are those of the attempts asked for.
 */

export function menuOf(contents: readonly AttemptContent[]): WeakSpotsTopicMenu {
  const byTopic = new Map<string, { title: string; attemptCount: number; newestFinishedAt: number }>();
  for (const { attempt } of contents) {
    if (attempt.topicId === null || attempt.topicTitle === null) continue;
    const found = byTopic.get(attempt.topicId) ?? { title: attempt.topicTitle, attemptCount: 0, newestFinishedAt: 0 };
    found.attemptCount += 1;
    found.newestFinishedAt = Math.max(found.newestFinishedAt, attempt.finishedAt ?? 0);
    byTopic.set(attempt.topicId, found);
  }
  const topics = [...byTopic].map(([topicId, found]) => ({ topicId, ...found }));
  topics.sort((a, b) => b.newestFinishedAt - a.newestFinishedAt || a.title.localeCompare(b.title) || a.topicId.localeCompare(b.topicId));
  return { allCount: contents.length, topics };
}

export function windowOf(contents: readonly AttemptContent[], topicId: string | null): WeakSpotsWindowAttempt[] {
  return contents
    .map((content) => content.attempt)
    .filter((attempt) => topicId === null || (attempt.topicId === topicId && attempt.topicTitle !== null))
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || a.id.localeCompare(b.id))
    .slice(0, WEAK_SPOTS_WINDOW);
}

export function itemsOf(contents: readonly AttemptContent[], attemptIds: readonly string[]): WeakSpotsJudgedItem[] {
  return contents.filter((content) => attemptIds.includes(content.attempt.id)).flatMap((content) => content.items);
}

type WeakSpotsReadMocks = {
  menu: Mock<() => Promise<WeakSpotsTopicMenu>>;
  window: Mock<(topicId: string | null) => Promise<WeakSpotsWindowAttempt[]>>;
  items: Mock<(attemptIds: readonly string[]) => Promise<WeakSpotsJudgedItem[]>>;
};

/** Makes the three reads answer from `contents` until the next call; a `mockReturnValueOnce` still goes first. */
export function serveWeakSpots(mocks: WeakSpotsReadMocks, contents: readonly AttemptContent[]): void {
  mocks.menu.mockImplementation(async () => menuOf(contents));
  mocks.window.mockImplementation(async (topicId) => windowOf(contents, topicId));
  mocks.items.mockImplementation(async (attemptIds) => itemsOf(contents, attemptIds));
}
