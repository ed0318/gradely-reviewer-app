import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptStatus, Exam, ExamAttempt } from '@/db/records';

/**
 * QA for the Exam detail screen's wiring (AC4, AC7, AC8, AC9, AC12): the one primary action for each latest-attempt
 * state and where it goes, Retake copying attempt 1 when the latest attempt was a missed-only retake, the status card
 * and attempt rows opening Results, and Delete from the ⋮ (success and failure). `ExamDetailReady` is called as a
 * function with the real `useExamRetake` and `useExamDeletion`; only the charge flow, the database actions and the
 * shared components are stand-ins.
 */

const fakes = vi.hoisted(() => {
  const stand = (name: string) => Object.assign(() => null, { displayName: name });
  return {
    standIns: (...names: string[]) => Object.fromEntries(names.map((name) => [name, stand(name)])),
    charge: { onReady: null as null | ((attemptId: string) => void), begin: vi.fn(), dismiss: vi.fn(), isBusy: false },
    confirm: { confirmDelete: vi.fn(), confirmModal: null },
    pending: { count: 0, isRetrying: false, isStillOffline: false, retryNow: vi.fn(async () => undefined) },
  };
});

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('react-native-svg', () => ({ default: () => null, Line: () => null, Path: () => null }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: {} }));
vi.mock('@/components/season/SeasonCorner', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyStateWithAction', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/AnnouncedNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/BackBar', () => fakes.standIns('BackBar', 'BarAction'));
vi.mock('@/components/AnchoredMenu', () => ({ ...fakes.standIns('AnchoredMenu'), useMenuAnchor: () => ({ ref: { current: null }, anchor: null, open: vi.fn(), close: vi.fn() }) }));
vi.mock('@/features/topics/components/MenuRow', () => fakes.standIns('MenuRow'));
vi.mock('@/features/exams/components/ChargeSheets', () => fakes.standIns('ChargeSheets'));
vi.mock('@/components/ConfirmDeleteModal', () => ({ useConfirmDelete: () => fakes.confirm }));
vi.mock('@/features/exams/hooks/usePendingCharges', () => ({ usePendingCharges: () => fakes.pending }));
vi.mock('@/features/exams/hooks/useChargeFlow', () => ({
  useChargeFlow: (onReady: (attemptId: string) => void) => {
    fakes.charge.onReady = onReady;
    return { state: { kind: 'idle' }, isBusy: fakes.charge.isBusy, begin: fakes.charge.begin, dismiss: fakes.charge.dismiss, retry: vi.fn() };
  },
}));
vi.mock('@/features/exams/actions', () => ({ removeExam: vi.fn(async () => true), savePendingRetake: vi.fn(async () => null) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { AccessibilityInfo } = await import('react-native');
const { removeExam, savePendingRetake } = await import('@/features/exams/actions');
const { buildExamDetailView } = await import('../examDetailView');
const { ExamDetailReady } = await import('../components/ExamDetailReady');
const { ExamDetailFooter } = await import('../components/ExamDetailFooter');
const { ExamStatusCard } = await import('../components/ExamStatusCard');
const { ExamWaitingCard } = await import('../components/ExamWaitingCard');
const { AttemptRow } = await import('../components/AttemptRow');
const { ExamDetailHeader } = await import('../components/ExamDetailHeader');
const { ExamMenu } = await import('../components/ExamMenu');

type Props = Record<string, unknown>;
const propsOf = (tree: unknown, name: string): Props => allNamed(tree, name)[0]?.props as Props;
const press = (props: Props) => (props.onPress as () => void)();

const EXAM: Exam = { id: 'e', topicId: 't', name: 'Numerical drill #5', itemCount: 30, shuffleQuestions: false, shuffleChoices: false, createdAt: new Date(2026, 11, 8).getTime() };
const attempt = (attemptNumber: number, status: AttemptStatus, overrides: Partial<ExamAttempt> = {}): ExamAttempt => ({
  id: `a${attemptNumber}`,
  examId: 'e',
  attemptNumber,
  chargeId: `c${attemptNumber}`,
  chargeAttemptedAt: null,
  unitsCharged: 30,
  scheduledAt: null,
  remindMinutesBefore: null,
  notificationId: null,
  startedAt: null,
  finishedAt: status === 'finished' ? new Date(2026, 11, attemptNumber).getTime() : null,
  score: status === 'finished' ? 24 : null,
  totalPoints: status === 'finished' ? 30 : null,
  status,
  sourceAttemptId: null,
  onlyMissed: false,
  currentPosition: 0,
  elapsedSeconds: 754,
  ...overrides,
});
/** Attempt 1 the whole exam; attempt 2 a missed-only retake of 5 items. */
const MISSED_ONLY_LATEST = [attempt(1, 'finished'), attempt(2, 'finished', { unitsCharged: 5, onlyMissed: true, sourceAttemptId: 'a1', score: 4, totalPoints: 5 })];
const SCORES = { status: 'ready' as const, summary: { stats: { tries: 2, bestFraction: 0.8, averageFraction: 0.8 }, chart: [] } };

const openDetail = (attempts: ExamAttempt[], onReload = vi.fn()) => {
  const view = buildExamDetailView(EXAM, attempts);
  return renderHook(() => callComponent(ExamDetailReady, { exam: EXAM, topicTitle: 'Civil Service - Numerical', view, scores: SCORES, onReload, onRetryScores: vi.fn() }));
};
const askedDelete = () => fakes.confirm.confirmDelete.mock.calls.at(-1)?.[0] as { title: string; confirmLabel: string; cascadeItems: Array<{ label: string }>; onConfirm: () => void };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(router.canGoBack).mockReturnValue(true);
  vi.mocked(removeExam).mockResolvedValue(true);
  fakes.charge.isBusy = false;
  fakes.pending.isRetrying = false;
  fakes.pending.isStillOffline = false;
});

describe('the one primary action follows the latest attempt (AC4, AC7)', () => {
  it.each([
    ['in_progress', { currentPosition: 6 }, 'Continue', 'Continue at question 7 of 30', 'play'],
    ['ready', {}, 'Start', 'Start, 30 items', 'play'],
    ['scheduled', { scheduledAt: new Date(2026, 11, 10, 19).getTime() }, 'Start now', 'Start now. Takes the exam before its scheduled time.', 'play'],
  ] as const)('latest %s: "%s" pushes the take screen for that attempt, over the detail', (status, overrides, label, spoken, icon) => {
    const tree = openDetail([attempt(1, 'finished'), attempt(2, status, overrides)]).result;
    const footer = propsOf(tree, 'ExamDetailFooter');
    const drawn = callComponent(ExamDetailFooter, footer);
    const button = propsOf(drawn, 'Button');
    expect(button).toMatchObject({ label, accessibilityLabel: spoken });
    expect((button.leading as { props: Props }).props.name).toBe(icon);
    expect(button.trailing).toBeUndefined();
    press(button);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a2' } });
    expect(fakes.charge.begin).not.toHaveBeenCalled();
  });

  it('latest finished: "Retake" with the price of the whole exam, the shuffle icon, and no take screen until the charge is through', () => {
    const tree = openDetail([attempt(1, 'finished')]).result;
    const button = propsOf(callComponent(ExamDetailFooter, propsOf(tree, 'ExamDetailFooter')), 'Button');
    expect(button).toMatchObject({ label: 'Retake', accessibilityLabel: 'Retake, 7.5 points. All 30 items again, in a new order.' });
    expect((button.leading as { props: Props }).props.name).toBe('shuffle');
    expect((button.trailing as { props: Props }).props.text).toBe('7.5 points');
    press(button);
    expect(fakes.charge.begin).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('latest waiting for internet: no footer, and the card holds Try again (pending charges)', async () => {
    const tree = openDetail([attempt(1, 'finished'), attempt(2, 'charging')]).result;
    expect(callComponent(ExamDetailFooter, propsOf(tree, 'ExamDetailFooter'))).toBeNull();
    const card = callComponent(ExamStatusCard, propsOf(tree, 'ExamStatusCard'));
    const waiting = callComponent(ExamWaitingCard, (card as { props: Props }).props);
    const note = propsOf(waiting, 'Note');
    expect(textsIn(waiting)).toContain('WAITING FOR INTERNET');
    expect(note.text).toBe("This exam is saved on this phone. Points are taken once, when the exam is made. The price follows the number of questions the topic has then.");
    const [retry] = note.actions as Array<{ label: string; onPress: () => void }>;
    expect(retry.label).toBe('Try again');
    retry.onPress();
    await settle();
    expect(fakes.pending.retryNow).toHaveBeenCalledTimes(1);
  });

  it('the waiting card says the server still did not answer after a Try again with no internet', () => {
    fakes.pending.isStillOffline = true;
    const tree = openDetail([attempt(1, 'charging')]).result;
    const waiting = callComponent(ExamWaitingCard, (callComponent(ExamStatusCard, propsOf(tree, 'ExamStatusCard')) as { props: Props }).props);
    expect(propsOf(waiting, 'Note').text).toBe('This exam is saved on this phone. Still no answer from the server. Try again later.');
  });

  it('while a retake charge runs: the footer button is busy (and so disabled), the ⋮ waits, and the waiting card offers no Try again', () => {
    fakes.charge.isBusy = true;
    const tree = openDetail([attempt(1, 'finished')]).result;
    expect(propsOf(tree, 'ExamDetailFooter').isBusy).toBe(true);
    expect(propsOf(callComponent(ExamDetailFooter, propsOf(tree, 'ExamDetailFooter')), 'Button').isBusy).toBe(true);
    expect(propsOf(tree, 'ExamDetailHeader').isDeleteDisabled).toBe(true);
    const waiting = callComponent(ExamWaitingCard, { isBusy: true });
    expect(propsOf(waiting, 'Note').actions).toEqual([]);
    expect(fakes.pending.retryNow).not.toHaveBeenCalled();
  });

  it('a Try again already running says "Trying…" even while busy, and a second tap does not start another', () => {
    fakes.pending.isRetrying = true;
    const waiting = callComponent(ExamWaitingCard, { isBusy: true });
    const [action] = propsOf(waiting, 'Note').actions as Array<{ label: string; onPress: () => void }>;
    expect(action.label).toBe('Trying…');
    action.onPress();
    expect(fakes.pending.retryNow).not.toHaveBeenCalled();
  });
});

describe('Retake on the detail retakes the whole exam (AC7)', () => {
  it('when the latest attempt was a missed-only retake of 5, Retake copies attempt 1, shuffled, priced at 30 items', async () => {
    const tree = openDetail(MISSED_ONLY_LATEST).result;
    const footer = propsOf(tree, 'ExamDetailFooter');
    expect(footer.footer).toEqual({ kind: 'retake', sourceAttemptId: 'a1', itemCount: 30, costUnits: 30 });
    const button = propsOf(callComponent(ExamDetailFooter, footer), 'Button');
    expect(button.accessibilityLabel).toBe('Retake, 7.5 points. All 30 items again, in a new order.');
    press(button);
    await fakes.charge.begin.mock.calls[0][0]();
    expect(savePendingRetake).toHaveBeenCalledWith({ sourceAttemptId: 'a1', mode: 'shuffled' });
    expect(savePendingRetake).not.toHaveBeenCalledWith(expect.objectContaining({ sourceAttemptId: 'a2' }));
  });

  it('once charged, the new attempt\'s take screen is pushed over the detail (Back from Results returns to it)', () => {
    openDetail(MISSED_ONLY_LATEST);
    fakes.charge.onReady?.('a3');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a3' } });
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('"Keep it for later" on the offline sheet reads the exam again, so the card can show Waiting for internet (AC12)', () => {
    const onReload = vi.fn();
    const tree = openDetail([attempt(1, 'finished')], onReload).result;
    const sheets = propsOf(tree, 'ChargeSheets');
    (sheets.onKeepOffline as () => void)();
    expect(fakes.charge.dismiss).toHaveBeenCalledTimes(1);
    expect(onReload).toHaveBeenCalledTimes(1);
    ((sheets.flow as Props).dismiss as () => void)();
    expect(onReload).toHaveBeenCalledTimes(2);
  });
});

describe('the status card and the attempt rows open Results (AC8)', () => {
  it('the LAST ATTEMPT card is the latest attempt\'s, says "Review", and pushes its Results', () => {
    const tree = openDetail([attempt(1, 'finished'), attempt(2, 'finished', { score: 27 })]).result;
    const card = callComponent(ExamStatusCard, propsOf(tree, 'ExamStatusCard')) as { props: Props };
    expect(card.props.text).toMatchObject({ eyebrow: 'LAST ATTEMPT', main: '27/30 · 90%', sub: 'Attempt 2 · Dec 2, 2026' });
    (card.props.onOpen as () => void)();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/results', params: { id: 'a2' } });
  });

  it.each([
    ['in_progress', 'IN PROGRESS'],
    ['ready', 'READY TO START'],
    ['scheduled', 'SCHEDULED'],
  ] as const)('the %s card only tells (%s): it has no tap of its own', (status, eyebrow) => {
    const tree = openDetail([attempt(1, status)]).result;
    const card = callComponent(ExamStatusCard, propsOf(tree, 'ExamStatusCard')) as { props: Props };
    expect((card.props.text as Props).eyebrow).toBe(eyebrow);
    expect(card.props.onOpen).toBeUndefined();
  });

  it('an attempt row is a labelled button that opens that attempt\'s Results', () => {
    const [row] = buildExamDetailView(EXAM, MISSED_ONLY_LATEST).history;
    const onOpen = vi.fn();
    const tree = renderHook(() => callComponent(AttemptRow, { row, onOpen })).result;
    const pressable = propsOf(tree, 'Pressable');
    expect(pressable.accessibilityRole).toBe('button');
    expect(String(pressable.accessibilityLabel)).toMatch(/^Attempt 2, .*Opens the results\.$/);
    press(pressable);
    expect(onOpen).toHaveBeenCalledWith('a2');
  });

  it('with no finished attempt, SCORES and ATTEMPTS are not drawn and "No scores yet" stands in', () => {
    const tree = openDetail([attempt(1, 'in_progress')]).result;
    expect(allNamed(tree, 'ExamScoresSection')).toHaveLength(0);
    expect(allNamed(tree, 'ExamAttemptsSection')).toHaveLength(0);
    expect(propsOf(tree, 'EmptyState')).toMatchObject({ title: 'No scores yet', subtitle: 'Finish this exam and its scores show up here.' });
  });

  it('with finished attempts, SCORES then ATTEMPTS, rows newest first with their ids', () => {
    const tree = openDetail(MISSED_ONLY_LATEST).result;
    expect(allNamed(tree, 'ExamScoresSection')).toHaveLength(1);
    const rows = propsOf(tree, 'ExamAttemptsSection').rows as Array<{ attemptId: string }>;
    expect(rows.map((row) => row.attemptId)).toEqual(['a2', 'a1']);
  });
});

describe('Delete from the detail\'s ⋮ (AC9)', () => {
  it('the ⋮ is labelled "Exam options" and its menu holds one rust row, Delete exam, titled with the name in capitals', () => {
    const onDelete = vi.fn();
    const header = renderHook(() => callComponent(ExamDetailHeader, { name: 'Señorita vocab', isDeleteDisabled: false, onDelete })).result;
    const pushed = propsOf(header, 'PushedScreenHeader');
    expect(pushed).toMatchObject({ backLabel: 'Back', eyebrow: 'EXAM', title: 'Señorita vocab' });
    expect(propsOf(pushed.trailing, 'BarAction')).toMatchObject({ icon: 'moreVertical', accessibilityLabel: 'Exam options', isDisabled: false });
    const onClose = vi.fn();
    const menu = callComponent(ExamMenu, { anchor: null, examName: 'Señorita vocab', onClose, onDelete });
    expect((menu as { props: Props }).props.title).toBe('SEÑORITA VOCAB');
    const row = propsOf(menu, 'MenuRow');
    expect(row).toMatchObject({ role: 'menuitem', icon: 'delete', label: 'Delete exam', hint: 'Removes this exam and all its attempts.' });
    press(row);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('asks first with the existing warning (the delete count leaves out an attempt waiting for internet), then deletes and returns to the screen below', async () => {
    const tree = openDetail([attempt(1, 'finished'), attempt(2, 'finished'), attempt(3, 'charging')]).result;
    (propsOf(tree, 'ExamDetailHeader').onDelete as () => void)();
    expect(askedDelete()).toMatchObject({ title: 'Delete “Numerical drill #5”?', confirmLabel: 'Delete exam' });
    expect(askedDelete().cascadeItems[0].label).toBe('All 2 attempts and their scores');
    expect(removeExam).not.toHaveBeenCalled();
    askedDelete().onConfirm();
    await settle();
    expect(removeExam).toHaveBeenCalledWith('e');
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
  });

  it('opened with nothing below it (a deep link), a delete lands on the Exams tab', async () => {
    vi.mocked(router.canGoBack).mockReturnValue(false);
    const tree = openDetail([attempt(1, 'finished')]).result;
    (propsOf(tree, 'ExamDetailHeader').onDelete as () => void)();
    askedDelete().onConfirm();
    await settle();
    expect(router.replace).toHaveBeenCalledWith('/exams');
  });

  it('a failed delete keeps the screen, shows "Could not delete this exam" at the top, and says nothing was deleted', async () => {
    vi.mocked(removeExam).mockRejectedValueOnce(new Error('disk'));
    const hook = openDetail([attempt(1, 'finished')]);
    (propsOf(hook.result, 'ExamDetailHeader').onDelete as () => void)();
    askedDelete().onConfirm();
    await settle();
    expect(router.back).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalledWith('Exam deleted');
    expect(propsOf(hook.result, 'AnnouncedNote')).toMatchObject({ icon: 'error', text: 'Could not delete this exam. Nothing was deleted. Try again.' });
  });
});
