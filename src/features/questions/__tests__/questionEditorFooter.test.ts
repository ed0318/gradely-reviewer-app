import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));

const { setFontScale } = await import('@/testing/reactNativeStub');
const { cleanupHooks, renderHook } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { QuestionEditorFooter } = await import('../components/QuestionEditorFooter');

const base = { type: 'truefalse' as const, isAdding: false, hasFailed: false, onDone: vi.fn(), onNext: vi.fn() };
const draw = (overrides: Partial<typeof base> = {}) => renderHook(() => callComponent(QuestionEditorFooter, { ...base, ...overrides })).result;

afterEach(() => {
  cleanupHooks();
  setFontScale(1);
  vi.clearAllMocks();
});

describe('the question editor footer (R-7)', () => {
  it('wraps only Next question in the question.next tour target', () => {
    const [target] = allNamed(draw(), 'TourTarget');
    expect(allNamed(draw(), 'TourTarget').map((element) => element.props.id)).toEqual(['question.next']);
    expect(allNamed(target, 'Button').map((element) => element.props.label)).toEqual(['Next question']);
  });

  it('Done is outline, Next question is primary, and each calls its own handler', () => {
    const onDone = vi.fn();
    const onNext = vi.fn();
    const [done, next] = allNamed(draw({ onDone, onNext }), 'Button');
    expect(done.props).toMatchObject({ label: 'Done', variant: 'outline', isDisabled: false, accessibilityHint: 'Saves this question and goes back to the topic' });
    expect(next.props).toMatchObject({ label: 'Next question', isBusy: false, accessibilityHint: 'Saves this one and opens a new true or false question' });
    expect(next.props.variant).toBeUndefined();
    (done.props.onPress as () => void)();
    (next.props.onPress as () => void)();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('while adding, Next question is busy with its label unchanged and Done is off', () => {
    const [done, next] = allNamed(draw({ isAdding: true }), 'Button');
    expect(next.props).toMatchObject({ label: 'Next question', isBusy: true });
    expect(done.props.isDisabled).toBe(true);
  });

  it('shows the danger note above the buttons only after a failure', () => {
    expect(allNamed(draw(), 'Note')).toHaveLength(0);
    const note = allNamed(draw({ hasFailed: true }), 'Note')[0];
    expect(note.props).toMatchObject({ tone: 'danger', text: 'Could not add the next question. Your question is saved. Try again.' });
  });

  it('stacks the pair with Next question on top at large text', () => {
    const rowStyle = (tree: unknown) => allNamed(tree, 'View')[1].props.style as unknown[];
    expect(rowStyle(draw())).not.toContainEqual({ flexDirection: 'column-reverse' });
    setFontScale(1.6);
    expect(rowStyle(draw())).toContainEqual({ flexDirection: 'column-reverse' });
  });
});
