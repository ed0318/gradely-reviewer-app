import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoticeRecord } from '@/db/records';

/**
 * QA (AC3, AC5, AC6, AC7, AC8, AC22): the Notifications screen (app/notifications.tsx with its real hook). SQLite
 * reads and the actions are stand-ins; nothing here touches the network, so it is the airplane-mode path too.
 */

const held = vi.hoisted(() => ({ lists: {} as Record<string, NoticeRecord[] | undefined>, searches: [] as string[] }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/lib/serverClock', () => ({ serverNow: () => 1_800_000_000_000 }));
vi.mock('@/features/notices/hooks', () => ({
  useNoticesQuery: (search: string) => {
    held.searches.push(search);
    return { data: held.lists[search] };
  },
}));
vi.mock('@/features/notices/actions', () => ({
  markAllNoticesSeen: vi.fn(async () => undefined),
  markNoticeOpened: vi.fn(async () => undefined),
  clearAllNotices: vi.fn(async () => undefined),
}));
const stubOf = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('@/components/Screen', () => stubOf('Screen'));
vi.mock('@/components/SearchField', () => stubOf('SearchField'));
vi.mock('@/components/EmptyState', () => stubOf('EmptyState'));
vi.mock('@/features/notices/components/NoticeList', () => stubOf('NoticeList'));
vi.mock('@/features/notices/components/NotificationsHeader', () => stubOf('NotificationsHeader'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { Alert, lastAlertButtons } = await import('@/testing/reactNativeStub');
const { clearAllNotices, markAllNoticesSeen, markNoticeOpened } = await import('@/features/notices/actions');
const { default: NotificationsScreen } = await import('../../../../app/notifications');

const NOW = 1_800_000_000_000;
const notice = (id: string, overrides: Partial<NoticeRecord> = {}): NoticeRecord => ({
  id,
  kind: 'points_received',
  title: 'Points received',
  body: 'Ben C. sent you 50 points.',
  url: '/points/history',
  fireAt: NOW - 60_000,
  isRead: false,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  held.lists = {};
  held.searches = [];
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

const mount = () => renderHook(() => NotificationsScreen());
const one = (tree: unknown, name: string) => allNamed(tree, name)[0];

describe('opening the list (AC3)', () => {
  it('zeroes the bell on open and again each time the screen comes back to the front', () => {
    held.lists[''] = [notice('points:1')];
    const screen = mount();
    expect(markAllNoticesSeen).toHaveBeenCalledTimes(1);
    screen.rerender();
    expect(markAllNoticesSeen).toHaveBeenCalledTimes(1);
    screen.blur();
    screen.focus();
    expect(markAllNoticesSeen).toHaveBeenCalledTimes(2);
  });

  it('marks nothing read by opening: every row reaches the list with its dot', () => {
    held.lists[''] = [notice('points:1'), notice('study:2026-12-13', { kind: 'study', url: '/(tabs)', fireAt: NOW - 120_000 })];
    const items = one(mount().result, 'NoticeList').props.items as Array<{ type: string; notice?: NoticeRecord }>;
    expect(items.filter((item) => item.type === 'notice').map((item) => item.notice?.isRead)).toEqual([false, false]);
    expect(markNoticeOpened).not.toHaveBeenCalled();
  });
});

describe('tapping a row (AC8, AC-A4)', () => {
  it('a "points received" row marks itself read and pushes History', () => {
    held.lists[''] = [notice('points:7')];
    const onOpen = one(mount().result, 'NoticeList').props.onOpen as (row: NoticeRecord) => void;
    onOpen(notice('points:7'));
    expect(markNoticeOpened).toHaveBeenCalledWith('points:7');
    expect(router.push).toHaveBeenCalledWith('/points/history');
  });

  it('a low-points row pushes the Points screen, a study row switches to Home', () => {
    held.lists[''] = [notice('low-points:a')];
    const onOpen = one(mount().result, 'NoticeList').props.onOpen as (row: NoticeRecord) => void;
    onOpen(notice('low-points:a', { kind: 'low_points', url: '/points' }));
    onOpen(notice('study:2026-12-13', { kind: 'study', url: '/(tabs)' }));
    expect(router.push).toHaveBeenCalledWith('/points');
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)');
  });
});

describe('Clear all (AC6)', () => {
  it('asks first; Cancel clears nothing', () => {
    held.lists[''] = [notice('points:1')];
    (one(mount().result, 'NotificationsHeader').props.onClear as () => void)();
    expect(Alert.alert).toHaveBeenCalledWith('Clear all notifications?', 'This empties the list on this phone. Reminders still to come are kept.', expect.any(Array));
    lastAlertButtons().find((button) => button.text === 'Cancel')?.onPress?.();
    expect(clearAllNotices).not.toHaveBeenCalled();
  });

  it('the destructive Clear all clears once', () => {
    held.lists[''] = [notice('points:1')];
    (one(mount().result, 'NotificationsHeader').props.onClear as () => void)();
    const action = lastAlertButtons().find((button) => button.style === 'destructive');
    expect(action?.text).toBe('Clear all');
    action?.onPress?.();
    expect(clearAllNotices).toHaveBeenCalledTimes(1);
  });

  it('is disabled while the list loads and when there is nothing at all', () => {
    held.lists[''] = undefined;
    expect(one(mount().result, 'NotificationsHeader').props.isClearDisabled).toBe(true);
    cleanupHooks();
    held.lists[''] = [];
    expect(one(mount().result, 'NotificationsHeader').props.isClearDisabled).toBe(true);
    cleanupHooks();
    held.lists[''] = [notice('points:1')];
    expect(one(mount().result, 'NotificationsHeader').props.isClearDisabled).toBe(false);
  });
});

describe('empty and search (AC5, AC7)', () => {
  it('nothing ever: the bell empty state, and no search field', () => {
    held.lists[''] = [];
    const tree = mount().result;
    expect(one(tree, 'EmptyState').props).toMatchObject({ icon: 'bell', title: 'No notifications', subtitle: 'Reminders and points updates show up here.' });
    expect(allNamed(tree, 'SearchField')).toHaveLength(0);
  });

  it('searches only after 200 ms of no typing, trimmed, and says nothing matches with the search kept', () => {
    held.lists[''] = [notice('points:1')];
    held.lists['zzz'] = [];
    const screen = mount();
    (one(screen.result, 'SearchField').props.onChangeText as (text: string) => void)('  zzz ');
    vi.advanceTimersByTime(199);
    screen.rerender();
    expect(held.searches).not.toContain('zzz');
    vi.advanceTimersByTime(1);
    screen.rerender();
    expect(held.searches.at(-1)).toBe('zzz');
    const tree = screen.result;
    expect(one(tree, 'EmptyState').props).toMatchObject({ title: 'Nothing matches “zzz”', subtitle: 'Search looks at exam names, sender names and the text of each notification.' });
    expect(allNamed(tree, 'SearchField')).toHaveLength(1);
    expect(one(tree, 'NotificationsHeader').props.isClearDisabled).toBe(false);
  });

  it('whitespace-only search is the full list, not a no-match', () => {
    held.lists[''] = [notice('points:1')];
    const screen = mount();
    (one(screen.result, 'SearchField').props.onChangeText as (text: string) => void)('   ');
    vi.advanceTimersByTime(200);
    screen.rerender();
    expect(held.searches.at(-1)).toBe('');
    expect(allNamed(screen.result, 'NoticeList')).toHaveLength(1);
  });

  it('unmounting mid-typing leaves no timer behind', () => {
    held.lists[''] = [notice('points:1')];
    const screen = mount();
    (one(screen.result, 'SearchField').props.onChangeText as (text: string) => void)('ben');
    screen.unmount();
    vi.advanceTimersByTime(500);
    expect(screen.setsAfterUnmount).toBe(0);
  });
});
