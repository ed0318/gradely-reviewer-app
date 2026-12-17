import { describe, expect, it, vi } from 'vitest';

/**
 * QA (T-A8): the Yes/No modal in front of every charge. No, and Android's back (onRequestClose), cancel;
 * only Yes confirms. The body states the price and the item count (copy table, T-A2).
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { SpendConfirmModal } = await import('../components/SpendConfirmModal');
type Request = Parameters<typeof SpendConfirmModal>[0]['request'];

function draw(request: Request) {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  const tree = callComponent(SpendConfirmModal, { request, onCancel, onConfirm });
  const [modal] = allNamed(tree, 'Modal');
  const button = (label: string) => allNamed(tree, 'Button').find((element) => element.props.label === label);
  return { tree, modal, button, onCancel, onConfirm };
}

describe('SpendConfirmModal', () => {
  // FINDING (T-A8): fails today. With no request the modal prices 0 items and `calculateExamCostUnits(0)` throws,
  // and New exam, Results and the exam detail all mount it with `request={null}` on every render.
  it('renders hidden, without throwing, while nothing is asked (every screen mounts it with no request)', () => {
    expect(draw(null).modal.props.visible).toBe(false);
  });

  it.each([
    ['create', 'Create this exam'],
    ['schedule', 'Schedule this exam'],
    ['retake', 'Retake this exam'],
  ] as const)('titles a %s "%s"', (kind, title) => {
    const { modal, tree } = draw({ kind, itemCount: 20 });
    expect(modal.props.visible).toBe(true);
    expect(textsIn(tree)).toContain(title);
  });

  it('says the price and the item count: 100 items is 25 points', () => {
    expect(textsIn(draw({ kind: 'create', itemCount: 100 }).tree)).toContain('This uses 25 points for 100 items. Are you sure you want to proceed?');
  });

  it('says "1 item" for exactly one, priced at a quarter point', () => {
    const body = textsIn(draw({ kind: 'retake', itemCount: 1 }).tree).find((text) => text.startsWith('This uses'));
    expect(body).toMatch(/^This uses 0\.25 points? for 1 item\. /);
  });

  it('No cancels and Yes confirms, never the other way round', () => {
    const { button, onCancel, onConfirm } = draw({ kind: 'create', itemCount: 20 });
    (button('No')?.props.onPress as () => void)();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    (button('Yes')?.props.onPress as () => void)();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("Android's back button cancels: it spends nothing", () => {
    const { modal, onCancel, onConfirm } = draw({ kind: 'schedule', itemCount: 8 });
    expect(modal.props.onRequestClose).toBe(onCancel);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
