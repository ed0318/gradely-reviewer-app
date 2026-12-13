import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/InlineActionButton', () => import('@/testing/componentStubs'));
vi.mock('expo-clipboard', () => ({ getStringAsync: vi.fn(), setStringAsync: vi.fn() }));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/SeasonCorner', () => import('@/testing/componentStubs'));
vi.mock('@/features/points/hooks/useCheapestPackPrice', () => ({ useCheapestPackPrice: () => '₱49' }));
vi.mock('../earnPointsSwitch', () => ({ isEarnPointsOn: false }));
vi.mock('../components/WhyAdPointsSheet', () => ({ WhyAdPointsSheet: () => null }));
vi.mock('expo-notifications', () => ({}));
vi.mock('@/notifications/notificationChannels', () => ({ LOW_POINTS_CHANNEL: 'x', setUpNotificationChannels: vi.fn() }));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: vi.fn() }));
let heldBalance: number | null = -120;
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: heldBalance }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, byLabel, callComponent, textsIn } = await import('@/testing/elementTree');
const { PointsBalanceCard } = await import('../components/PointsBalanceCard');
const { BalanceHeader } = await import('../components/BalanceHeader');
const { PointsButton } = await import('@/components/PointsButton');
const { NotEnoughPointsSheet } = await import('@/features/exams/components/NotEnoughPointsSheet');
const { ExamCostStrip } = await import('@/features/exams/components/ExamCostStrip');
const { CreateExamFooter } = await import('@/features/exams/components/CreateExamFooter');
const { SendFormStep } = await import('../send/components/SendFormStep');
const { createInitialSendState } = await import('../send/sendPointsState');
const { describePointsError } = await import('../send/sendWords');
const { describeLowPointsAlert } = await import('@/notifications/lowPointsNotification');
const { decideLowPointsAlert } = await import('../lowPointsAlert');

const NOTE = 'Below zero after a refund. Points you buy cover it first.';
const SEND_REASON = 'You cannot send points while your balance is below zero. Points you buy cover it first.';
const EXAM_REASON = 'Your balance is below zero after a refund, so you cannot create exams yet. Points you buy cover it first.';

afterEach(() => cleanupHooks());
const draw = (component: unknown, props: Record<string, unknown>) => renderHook(() => callComponent(component, props)).result;

describe('the Points card at −120 units (AC15, AC16)', () => {
  const card = (props: Record<string, unknown> = {}) => draw(PointsBalanceCard, { balanceUnits: -120, sendableUnits: 0, isOffline: false, checkedAt: null, onOpenHistory: vi.fn(), ...props });

  it('shows "−30" with the note and no "you can send" line, and reads it aloud from the absolute value', () => {
    const tree = card();
    const texts = textsIn(tree);
    expect(texts).toContain('−30');
    expect(texts).toContain(NOTE);
    expect(texts.join(' ')).not.toContain('You can send');
    expect(texts.join(' ')).not.toContain('no points to send');
    expect(byLabel(tree, `Minus 30 points. ${NOTE}`)).toBeDefined();
  });

  it('says "point" only for exactly one point below zero, and quarter points exactly', () => {
    expect(textsIn(card({ balanceUnits: -4 }))).toContain('point');
    expect(byLabel(card({ balanceUnits: -4 }), `Minus 1 point. ${NOTE}`)).toBeDefined();
    expect(textsIn(card({ balanceUnits: -161 }))).toContain('−40.25');
    expect(byLabel(card({ balanceUnits: -161 }), `Minus 40.25 points. ${NOTE}`)).toBeDefined();
  });

  it('offline with the cached balance: the same card, with the last-checked line', () => {
    const texts = textsIn(card({ isOffline: true, checkedAt: Date.UTC(2026, 11, 12, 4, 0) }));
    expect(texts).toContain('−30');
    expect(texts).toContain(NOTE);
    expect(texts.some((text) => text.startsWith('Offline · last checked'))).toBe(true);
  });

  it('is the usual card at zero or above', () => {
    const texts = textsIn(card({ balanceUnits: 80, sendableUnits: 80 }));
    expect(texts).not.toContain(NOTE);
    expect(texts).toContain('You can send up to 20 points');
  });
});

describe('the History header', () => {
  const header = (balanceUnits: number | null) => draw(BalanceHeader, { balanceUnits, onGetPoints: vi.fn() });

  it('shows the amount below zero with the note, and drops the note once a purchase covers it', () => {
    expect(textsIn(header(-120))).toEqual(expect.arrayContaining(['−30', NOTE]));
    expect(byLabel(header(-120), `Points you can use: Minus 30 points. ${NOTE}`)).toBeDefined();
    const covered = textsIn(header(80));
    expect(covered).toContain('20');
    expect(covered).not.toContain(NOTE);
  });

  it('keeps a dash while the balance is unknown', () => {
    expect(textsIn(header(null))).toContain('–');
  });
});

describe('the Points button', () => {
  it('reads a balance below zero as "Minus 30 points, below zero", and an ordinary one as before', () => {
    heldBalance = -120;
    expect(allNamed(draw(PointsButton, {}), 'Pressable')[0].props.accessibilityLabel).toBe('Minus 30 points, below zero');
    heldBalance = 4;
    expect(allNamed(draw(PointsButton, {}), 'Pressable')[0].props.accessibilityLabel).toBe('1 point');
    heldBalance = -120;
  });
});

describe('the exam screens below zero', () => {
  it('opens the not-enough sheet with the same title, a reason line, and Buy points', () => {
    const tree = draw(NotEnoughPointsSheet, { need: { itemCount: 30, neededUnits: 30 }, balanceUnits: -120, onBuyPoints: vi.fn() });
    const texts = textsIn(tree);
    expect(texts).toContain('A 30-item exam needs 7.5 points. You have −30.');
    expect(texts).toContain(EXAM_REASON);
    expect(allNamed(tree, 'Button')[0].props.label).toBe('Buy points · from ₱49');
  });

  it('offers a quiet Earn points button only when Earn is given', () => {
    const base = { need: { itemCount: 30, neededUnits: 30 }, balanceUnits: 4, onBuyPoints: vi.fn() };
    expect(allNamed(draw(NotEnoughPointsSheet, base), 'Button').map((button) => button.props.label)).toEqual(['Buy points · from ₱49']);
    expect(allNamed(draw(NotEnoughPointsSheet, { ...base, onEarnPoints: vi.fn() }), 'Button').map((button) => button.props.label)).toEqual(['Buy points · from ₱49', 'Earn points']);
  });

  it('is the old sheet, with no reason line, for a balance of zero or more', () => {
    const texts = textsIn(draw(NotEnoughPointsSheet, { need: { itemCount: 30, neededUnits: 30 }, balanceUnits: 4, onBuyPoints: vi.fn() }));
    expect(texts).toContain('A 30-item exam needs 7.5 points. You have 1.');
    expect(texts).not.toContain(EXAM_REASON);
  });

  it('still opens when a retake was stopped before its item count was read: no price cell, the reason shown', () => {
    const tree = draw(NotEnoughPointsSheet, { need: null, balanceUnits: -120, onBuyPoints: vi.fn() });
    const texts = textsIn(tree);
    expect(texts).toContain('You do not have enough points for this exam. Your balance is −30 points.');
    expect(texts).toContain(EXAM_REASON);
    expect(texts).not.toContain('NEEDED');
  });

  it('puts the reason under the cost strip, only below zero', () => {
    expect(textsIn(draw(ExamCostStrip, { itemCount: 30, costUnits: 30, balanceUnits: -120 }))).toContain(EXAM_REASON);
    expect(textsIn(draw(ExamCostStrip, { itemCount: 30, costUnits: 30, balanceUnits: 120 }))).not.toContain(EXAM_REASON);
    expect(textsIn(draw(ExamCostStrip, { itemCount: 30, costUnits: 30 }))).not.toContain(EXAM_REASON);
  });

  it('shows the balance before and after a purchase with the minus sign', () => {
    const texts = textsIn(draw(CreateExamFooter, { isScheduled: false, costUnits: 30, balanceUnits: -120, balanceAfter: -150, problem: null, isBusy: false, isDisabled: false, onSubmit: vi.fn() }));
    expect(texts).toContain('−30 → ');
    expect(texts).toContain('−37.5');
  });
});

describe('Send below zero', () => {
  const form = (balanceUnits: number | null, sendableUnits: number | null) =>
    draw(SendFormStep, {
      state: createInitialSendState(),
      pointsText: '',
      maxPoints: sendableUnits === null ? null : Math.floor(sendableUnits / 4),
      sendableUnits,
      balanceUnits,
      canContinue: false,
      sendableStatus: 'ready',
      onRetrySendable: vi.fn(),
      onChangeRecipientId: vi.fn(),
      onPasteRecipientId: vi.fn(),
      onChangePointsText: vi.fn(),
      onStepPoints: vi.fn(),
      onBlurRecipientId: vi.fn(),
      onBlurPoints: vi.fn(),
      onContinue: vi.fn(),
    });

  it('gives the reason once, with Continue off and the fields locked (AC15)', () => {
    const tree = form(-120, 0);
    const notes = allNamed(tree, 'InfoNote').map((note) => note.props.text);
    expect(notes).toContain(SEND_REASON);
    expect(textsIn(tree).join(' ')).not.toContain('You have no points to send');
    expect(allNamed(tree, 'Button').find((button) => button.props.label === 'Continue')?.props.isDisabled).toBe(true);
  });

  it('keeps the old rule line when the balance is zero or more but nothing can be sent', () => {
    const notes = allNamed(form(40, 0), 'InfoNote').map((note) => String(note.props.text));
    expect(notes.some((note) => note.startsWith('Only points you buy can be sent.'))).toBe(true);
    expect(notes).not.toContain(SEND_REASON);
  });

  it('uses the same reason under the points field after a refused send', () => {
    expect(describePointsError('over_sendable', 0, false, true)).toBe(SEND_REASON);
    expect(describePointsError('over_sendable', 0, false, false)).toBe('You have no points to send. Only points you buy can be sent.');
    expect(describePointsError(null, 0, false, true)).toBeNull();
  });
});

describe('the low-points alert below zero', () => {
  const ARMED = { isAlertOn: true, thresholdUnits: 0, isAlerted: false };

  it('counts a balance below zero as below any number, fires once, and re-arms at the number or above', () => {
    expect(decideLowPointsAlert(ARMED, -120)).toBe('send');
    expect(decideLowPointsAlert({ ...ARMED, isAlerted: true }, -120)).toBe('none');
    expect(decideLowPointsAlert({ ...ARMED, isAlerted: true }, 80)).toBe('rearm');
  });

  it('never says "−30 points left"', () => {
    const below = describeLowPointsAlert(-120);
    expect(`${below.title} ${below.body}`).not.toContain('−30');
    expect(below.title).toBe('Your balance is below zero');
    expect(below.body).toBe('Points were taken back after a refund. Points you buy cover it first.');
    expect(describeLowPointsAlert(20).body).toBe('You have 5 points left. 1 exam item costs 0.25 points.');
  });
});
