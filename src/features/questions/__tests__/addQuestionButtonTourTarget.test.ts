import { describe, expect, it, vi } from 'vitest';

/** R-6 / R-10: on an empty topic the tour points at Write a question, so the floating Add question button is not a target there. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/layout/useFloatingBottom', () => ({ useFloatingBottom: () => 16 }));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { AddQuestionButton } = await import('../components/AddQuestionButton');

const targetOf = (props: { isPointedAt?: boolean }) => allNamed(callComponent(AddQuestionButton, { onPress: vi.fn(), isBusy: false, ...props }), 'TourTarget')[0].props;

describe('AddQuestionButton tour target', () => {
  it('is topic.addQuestion and on by default', () => {
    expect(targetOf({})).toMatchObject({ id: 'topic.addQuestion', isEnabled: true });
  });

  it('is turned off, but stays a wrapper, when the topic has no questions', () => {
    expect(targetOf({ isPointedAt: false })).toMatchObject({ id: 'topic.addQuestion', isEnabled: false });
  });
});
