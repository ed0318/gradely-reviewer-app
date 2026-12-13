import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Sheet', () => import('@/testing/componentStubs'));
vi.mock('@/components/useControlledSheet', () => ({ useControlledSheet: () => ({ sheetRef: { current: null }, onOpenChange: vi.fn() }) }));
vi.mock('../earnPointsSwitch', () => ({ isEarnPointsOn: true }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { BelowZeroBuyNote } = await import('../components/BelowZeroBuyNote');
const { SendHowItWorks } = await import('../send/components/SendHowItWorks');
const { SendConfirmStep } = await import('../send/components/SendConfirmStep');
const { WhyAdPointsSheet } = await import('../components/WhyAdPointsSheet');
const { createInitialSendState } = await import('../send/sendPointsState');
const { describeBuyBelowZeroNote, describeSendRefundWarning } = await import('../refundWords');

afterEach(() => cleanupHooks());
const draw = (component: unknown, props: Record<string, unknown>) => renderHook(() => callComponent(component, props)).result;

describe('the Buy screen before paying below zero (T6 issue M1)', () => {
  it('says the amount below zero once, with the unit word that fits its size, and what a purchase does to it', () => {
    expect(describeBuyBelowZeroNote(-120)).toBe('Your balance is −30 points after a refund. Points you buy cover it first.');
    expect(describeBuyBelowZeroNote(-4)).toBe('Your balance is −1 point after a refund. Points you buy cover it first.');
    expect(describeBuyBelowZeroNote(-1)).toBe('Your balance is −0.25 points after a refund. Points you buy cover it first.');
    expect(describeBuyBelowZeroNote(-161)).toBe('Your balance is −40.25 points after a refund. Points you buy cover it first.');
  });

  it('shows the note only below zero', () => {
    const note = (balanceUnits: number | null) => allNamed(draw(BelowZeroBuyNote, { balanceUnits }), 'InfoNote');
    expect(note(-120)[0]?.props).toMatchObject({ tone: 'danger', text: 'Your balance is −30 points after a refund. Points you buy cover it first.' });
    expect(note(0)).toHaveLength(0);
    expect(note(80)).toHaveLength(0);
    expect(note(null)).toHaveLength(0);
  });
});

describe('send screens say a refund takes sent points back (T6)', () => {
  it('How sending works no longer says sent points cannot be taken back, nor that received points "stay with you"', () => {
    const all = textsIn(draw(SendHowItWorks, { onOpenWhy: vi.fn() })).join(' | ');
    expect(all).toContain('If your purchase is refunded, points you sent from it are taken back.');
    expect(all).toContain('Points from ads and points sent to you cannot be sent on.');
    expect(all).not.toContain('cannot be taken back');
    expect(all).not.toContain('stay with you.');
  });

  it('the confirm step names the recipient in the warning', () => {
    const state = { ...createInitialSendState(), step: 'confirm' as const, request: { recipientPublicId: 'BenC4k9', points: 50 }, idempotencyKey: 'k', preview: { recipient: { displayName: 'Ben C.', publicId: 'BenC4k9' }, points: 50, units: 200, balanceAfterUnits: 368, sendableAfterUnits: 368 } };
    const notes = allNamed(draw(SendConfirmStep, { state, onSend: vi.fn(), onChange: vi.fn() }), 'InfoNote').map((note) => note.props.text);
    expect(notes).toContain('You cannot undo a send. If your purchase is refunded, we take these points back from Ben C. and tell them the purchase was refunded.');
    expect(describeSendRefundWarning('Ben C.')).toBe(notes[0]);
  });

  it('the why-sheet says received points cannot be sent on, not that they stay with you', () => {
    const texts = textsIn(draw(WhyAdPointsSheet, { visible: true, onClose: vi.fn() }));
    expect(texts.join(' ')).toContain('Points sent to you cannot be sent on either. Points you buy can be sent. Points from ads never expire.');
    expect(texts.join(' ')).toContain('Points from ads, including the ad bonus, are for your own exams.');
    expect(texts.join(' ')).not.toContain('stay with you too');
  });
});
