import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptStatus, Exam, ExamAttempt } from '@/db/records';
import { manilaEpoch } from '@/lib/manilaDay';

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
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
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
vi.mock('@/features/exams/hooks/useSpendConfirmation', () => import('@/testing/spendConfirmationStub'));
vi.mock('@/features/exams/hooks/useChargeFlow', () => ({
  useChargeFlow: (onReady: (attemptId: string) => void) => {
    fakes.charge.onReady = onReady;
    return { state: { kind: 'idle' }, isBusy: fakes.charge.isBusy, begin: fakes.charge.begin, dismiss: fakes.charge.dismiss, retry: vi.fn() };
  },
}));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/questions', () => ({ countQuestionsByTopic: vi.fn(async () => 24) }));
vi.mock('@/features/exams/actions', () => ({ removeExam: vi.fn(async () => true), savePendingRetake: vi.fn(async () => null) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { AccessibilityInfo } = await import('react-native');
const { removeExam, savePendingRetake } = await import('@/features/exams/actions');
const { countQuestionsByTopic } = await import('@/db/repositories/questions');
const { invalidateQueries } = await import('@/lib/query');
const { buildExamDetailView } = await import('../examDetailView');
const { ExamDetailReady } = await import('../components/ExamDetailReady');
const { ExamDetailFooter } = await import('../components/ExamDetailFooter');
const { StudyTopicFlashcardsButton } = await import('../components/StudyTopicFlashcardsButton');
const { ExamStatusCard } = await import('../components/ExamStatusCard');
const { ExamWaitingCard } = await import('../components/ExamWaitingCard');
const { AttemptRow } = await import('../components/AttemptRow');
const { ExamDetailHeader } = await import('../components/ExamDetailHeader');
const { ExamMenu } = await import('../components/ExamMenu');

type Props = Record<string, unknown>;
const propsOf = (tree: unknown, name: string): Props => allNamed(tree, name)[0]?.props as Props;
const press = (props: Props) => (props.onPress as () => void)();

const EXAM: Exam = { id: 'e', topicId: 't', name: 'Numerical drill #5', itemCount: 30, shuffleQuestions: false, shuffleChoices: false, createdAt: manilaEpoch(2026, 12, 8) };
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
  finishedAt: status === 'finished' ? manilaEpoch(2026, 12, attemptNumber) : null,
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
  vi.mocked(countQuestionsByTopic).mockResolvedValue(24);
  fakes.charge.isBusy = false;
  fakes.pending.isRetrying = false;
  fakes.pending.isStillOffline = false;
});

describe('the one primary action follows the latest attempt (AC4, AC7)', () => {
  it.each([
    ['in_progress', { currentPosition: 6 }, 'Continue', 'Continue at question 7 of 30', 'play'],
    ['ready', {}, 'Start', 'Start, 30 items', 'play'],
    ['scheduled', { scheduledAt: manilaEpoch(2026, 12, 10, 19) }, 'Start now', 'Start now. Takes the exam before its scheduled time.', 'play'],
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

describe('the topic flashcards button under Start and Start now (AC1 to AC4, AC8, AC9)', () => {
  const SCHEDULED = { scheduledAt: manilaEpoch(2026, 12, 10, 19) };
  const footerOf = (tree: unknown) => callComponent(ExamDetailFooter, propsOf(tree, 'ExamDetailFooter'));
  /** The footer's buttons in order: the primary, then the flashcards button (a child component, drawn here). */
  const buttonsOf = (tree: unknown) => {
    const footer = footerOf(tree);
    const primary = allNamed(footer, 'Button').map((element) => element.props as Props);
    const review = allNamed(footer, 'StudyTopicFlashcardsButton').map((element) => propsOf(callComponent(StudyTopicFlashcardsButton, element.props), 'Button'));
    return [...primary, ...review];
  };

  it.each([
    ['ready', {}, 'Start'],
    ['scheduled', SCHEDULED, 'Start now'],
  ] as const)('latest %s: an outline gallery button sits under "%s" with the spoken label, and no price or points', async (status, overrides, primary) => {
    const hook = openDetail([attempt(1, status, overrides)]);
    await settle();
    const [first, second] = buttonsOf(hook.result);
    expect(first.label).toBe(primary);
    expect(first.variant).toBeUndefined();
    expect(second).toMatchObject({ label: "Study the topic's flashcards", variant: 'outline', accessibilityLabel: "Study the topic's flashcards, 24 cards. Does not start the exam." });
    expect((second.leading as { props: Props }).props.name).toBe('gallery');
    expect(second.trailing).toBeUndefined();
    expect(JSON.stringify([first.accessibilityLabel, second.accessibilityLabel])).not.toMatch(/point|price|₱/i);
    expect(buttonsOf(hook.result)).toHaveLength(2);
  });

  it('a scheduled time already passed still offers it', async () => {
    const hook = openDetail([attempt(1, 'scheduled', { scheduledAt: manilaEpoch(2026, 12, 1, 8) })]);
    await settle();
    expect(buttonsOf(hook.result).map((button) => button.label)).toEqual(['Start now', "Study the topic's flashcards"]);
  });

  it.each([
    ['in progress', 'Continue', [attempt(1, 'in_progress', { currentPosition: 6 })]],
    ['finished', 'Retake', [attempt(1, 'finished')]],
  ] as const)('%s: the footer holds only "%s", no flashcards button, and the count is not even read', async (_name, primary, attempts) => {
    const hook = openDetail([...attempts]);
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').flashcardEntry).toBeNull();
    const footer = footerOf(hook.result);
    expect(footer).not.toBeNull();
    // The footer draws the flashcards button one level deep, as its own component: look for that element, not a Button.
    expect(allNamed(footer, 'StudyTopicFlashcardsButton')).toHaveLength(0);
    expect(buttonsOf(hook.result).map((button) => button.label)).toEqual([primary]);
    expect(countQuestionsByTopic).not.toHaveBeenCalled();
  });

  it('finished then waiting for internet: no footer at all, so no flashcards button, and the count is not even read', async () => {
    const hook = openDetail([attempt(1, 'finished'), attempt(2, 'charging')]);
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').flashcardEntry).toBeNull();
    expect(footerOf(hook.result)).toBeNull();
    expect(countQuestionsByTopic).not.toHaveBeenCalled();
  });

  it('an unconfirmed latest attempt shows it only when the footer falls back to Start', async () => {
    const hook = openDetail([attempt(1, 'ready'), attempt(2, 'unconfirmed')]);
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').footer).toMatchObject({ kind: 'start' });
    expect(buttonsOf(hook.result)).toHaveLength(2);
    const noFallback = openDetail([attempt(1, 'finished'), attempt(2, 'unconfirmed')]);
    await settle();
    expect(propsOf(noFallback.result, 'ExamDetailFooter').flashcardEntry).toBeNull();
  });

  it('topic deleted: no button and no read; the rest of the detail is the same', async () => {
    const view = buildExamDetailView(EXAM, [attempt(1, 'ready')]);
    const hook = renderHook(() => callComponent(ExamDetailReady, { exam: { ...EXAM, topicId: null }, topicTitle: null, view, scores: SCORES, onReload: vi.fn(), onRetryScores: vi.fn() }));
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').flashcardEntry).toBeNull();
    expect(buttonsOf(hook.result).map((button) => button.label)).toEqual(['Start']);
    expect(countQuestionsByTopic).not.toHaveBeenCalled();
  });

  it('topic with 0 questions: no button', async () => {
    vi.mocked(countQuestionsByTopic).mockResolvedValue(0);
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    expect(buttonsOf(hook.result).map((button) => button.label)).toEqual(['Start']);
  });

  it('a failed count read: the button stays hidden, Start still opens the take screen, and one warning is logged (AC12)', async () => {
    vi.mocked(countQuestionsByTopic).mockRejectedValue(new Error('disk'));
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    expect(buttonsOf(hook.result).map((button) => button.label)).toEqual(['Start']);
    expect(console.warn).toHaveBeenCalledWith('[reviewer] exam flashcard count not read', expect.any(Error));
    press(buttonsOf(hook.result)[0]);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a1' } });
  });

  it('tapping it opens the topic\'s flashcards with from=exam, and starts nothing and charges nothing', async () => {
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    press(buttonsOf(hook.result)[1]);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]/flashcards', params: { id: 't', from: 'exam' } });
    expect(fakes.charge.begin).not.toHaveBeenCalled();
    expect(savePendingRetake).not.toHaveBeenCalled();
  });

  it('Start still opens the take screen after the review was opened, and the footer is unchanged', async () => {
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    press(buttonsOf(hook.result)[1]);
    hook.blur();
    hook.focus();
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').footer).toMatchObject({ kind: 'start', attemptId: 'a1' });
    vi.mocked(router.push).mockClear();
    press(buttonsOf(hook.result)[0]);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a1' } });
  });

  it('the topic gains its first question while the detail is in the stack: the button appears on return; deleting the last hides it (AC11)', async () => {
    vi.mocked(countQuestionsByTopic).mockResolvedValue(0);
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    expect(buttonsOf(hook.result)).toHaveLength(1);
    hook.blur();
    vi.mocked(countQuestionsByTopic).mockResolvedValue(1);
    invalidateQueries(['questions', 'flashcards', { topicId: 't' }]);
    hook.focus();
    await settle();
    expect(buttonsOf(hook.result)[1]).toMatchObject({ accessibilityLabel: "Study the topic's flashcards, 1 card. Does not start the exam." });
    hook.blur();
    vi.mocked(countQuestionsByTopic).mockResolvedValue(0);
    invalidateQueries(['questions', 'flashcards', { topicId: 't' }]);
    hook.focus();
    await settle();
    expect(buttonsOf(hook.result)).toHaveLength(1);
  });
});

describe('the flashcards button: order, fallbacks, time, and what it leaves alone (QA gaps, AC1 to AC4, AC10, AC13, AC14)', () => {
  const footerOf = (tree: unknown) => callComponent(ExamDetailFooter, propsOf(tree, 'ExamDetailFooter')) as { props: Props } | null;
  const reviewButtonOf = (tree: unknown) => {
    const [element] = allNamed(footerOf(tree), 'StudyTopicFlashcardsButton');
    return element === undefined ? undefined : propsOf(callComponent(StudyTopicFlashcardsButton, element.props), 'Button');
  };

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('the primary comes first and the flashcards button second inside one column with gap 6, so it sits directly under Start and is focused after it', async () => {
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    const root = footerOf(hook.result);
    expect(root).not.toBeNull();
    const children = (root!.props.children as unknown[]).filter((child) => child !== false && child != null) as Array<{ props: Props }>;
    expect(children).toHaveLength(2);
    // The primary button is wrapped for the tour (examDetail.primary).
    expect(allNamed(children[0], 'Button')).toHaveLength(1);
    expect((allNamed(children[0], 'Button')[0].props as Props).label).toBe('Start');
    expect(allNamed(children[1], 'StudyTopicFlashcardsButton')).toHaveLength(1);
    expect(root!.props.style).toMatchObject({ gap: 6 });
  });

  it('the flashcards button is an outline Button (52 high in the shared Button, over the 44 pt minimum) with no busy or disabled state of its own', async () => {
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    const review = reviewButtonOf(hook.result);
    expect(review).toMatchObject({ variant: 'outline' });
    expect(review?.isBusy).toBeUndefined();
    expect(review?.isDisabled).toBeUndefined();
  });

  it.each([
    ['ahead', manilaEpoch(2026, 12, 12, 19)],
    ['already passed', manilaEpoch(2026, 12, 9, 8)],
  ] as const)('with the clock frozen at 11 Dec 2026 10:00 Manila, a scheduled time %s still offers it under "Start now"', async (_when, scheduledAt) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-11T10:00:00+08:00'));
    const hook = openDetail([attempt(1, 'scheduled', { scheduledAt })]);
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').footer).toMatchObject({ kind: 'startNow' });
    expect(reviewButtonOf(hook.result)).toMatchObject({ label: "Study the topic's flashcards" });
  });

  it('an unconfirmed latest attempt over a scheduled one falls back to "Start now", so it shows', async () => {
    const hook = openDetail([attempt(1, 'scheduled', { scheduledAt: manilaEpoch(2026, 12, 12, 19) }), attempt(2, 'unconfirmed')]);
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').footer).toMatchObject({ kind: 'startNow', attemptId: 'a1' });
    expect(reviewButtonOf(hook.result)).toBeDefined();
  });

  it('an unconfirmed latest attempt over one in progress falls back to "Continue", so it does not show and nothing is read', async () => {
    const hook = openDetail([attempt(1, 'in_progress', { currentPosition: 2 }), attempt(2, 'unconfirmed')]);
    await settle();
    expect(propsOf(hook.result, 'ExamDetailFooter').footer).toMatchObject({ kind: 'continue' });
    expect(reviewButtonOf(hook.result)).toBeUndefined();
    expect(countQuestionsByTopic).not.toHaveBeenCalled();
  });

  it('an exam whose only attempt is unconfirmed has no footer, so no button and no read', async () => {
    const hook = openDetail([attempt(1, 'unconfirmed')]);
    await settle();
    expect(footerOf(hook.result)).toBeNull();
    expect(countQuestionsByTopic).not.toHaveBeenCalled();
  });

  it.each([
    ['a topic with 0 questions', () => vi.mocked(countQuestionsByTopic).mockResolvedValue(0)],
    ['a failed count read', () => vi.mocked(countQuestionsByTopic).mockRejectedValue(new Error('disk'))],
  ])('with %s, everything above the footer and the primary action are exactly as with the button shown (AC4, AC12)', async (_name, arrange) => {
    const shown = openDetail([attempt(1, 'ready')]);
    await settle();
    const snapshot = (tree: unknown) => ({
      header: { name: propsOf(tree, 'ExamDetailHeader').name, isDeleteDisabled: propsOf(tree, 'ExamDetailHeader').isDeleteDisabled },
      facts: propsOf(tree, 'ExamFactsLine'),
      card: propsOf(tree, 'ExamStatusCard').card,
      empty: propsOf(tree, 'EmptyState'),
      footer: propsOf(tree, 'ExamDetailFooter').footer,
      isBusy: propsOf(tree, 'ExamDetailFooter').isBusy,
      primary: (({ label, accessibilityLabel }) => ({ label, accessibilityLabel }))(propsOf(footerOf(tree), 'Button')),
    });
    const withButton = snapshot(shown.result);
    cleanupHooks();
    arrange();
    const hidden = openDetail([attempt(1, 'ready')]);
    await settle();
    expect(reviewButtonOf(hidden.result)).toBeUndefined();
    expect(snapshot(hidden.result)).toEqual(withButton);
  });

  it('works with no network: opening the detail and tapping the button make no request (AC10)', async () => {
    const fetchSpy = vi.fn(async () => {
      throw new TypeError('Network request failed');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    press(reviewButtonOf(hook.result)!);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]/flashcards', params: { id: 't', from: 'exam' } });
  });

  it('a tap from the screen prints exactly one [action] line with the card count and no id or title (AC13)', async () => {
    vi.stubGlobal('__DEV__', true);
    const lines: string[] = [];
    const log = vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
    const hook = openDetail([attempt(1, 'ready')]);
    await settle();
    press(reviewButtonOf(hook.result)!);
    log.mockRestore();
    const actions = lines.filter((line) => line.startsWith('[action]'));
    expect(actions).toEqual(['[action] Exam › Review with flashcards (24 cards)']);
    expect(actions[0]).not.toMatch(/\bt\b|Numerical|Civil Service/);
  });
});
