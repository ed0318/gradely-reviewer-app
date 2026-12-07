import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The component draws with react-native, which does not load in Node; these
// stand-ins are enough to read back what it wires to Back, the backdrop and Cancel.
const alertSpy = vi.fn();
vi.mock('react-native', () => {
  const part = (name: string) => Object.assign(() => null, { displayName: name });
  return {
    Alert: { alert: (...args: unknown[]) => alertSpy(...args) },
    KeyboardAvoidingView: part('KeyboardAvoidingView'),
    Modal: part('Modal'),
    Platform: { OS: 'android' },
    Pressable: part('Pressable'),
    ScrollView: part('ScrollView'),
    StyleSheet: { create: <T,>(styles: T) => styles },
    Text: part('Text'),
    TextInput: part('TextInput'),
    View: part('View'),
  };
});
vi.mock('@/theme/theme', () => {
  const any = new Proxy({}, { get: () => 'x' });
  return { color: any, font: any, radius: any };
});
vi.mock('@/theme/press', () => ({ IOS: false, IOS_DIM: {}, PRESS_CLIP: {}, RIPPLE: {}, RIPPLE_ON_PRIMARY: {} }));

const { EditorDialog } = await import('../EditorDialog');

type Props = Record<string, unknown> & { children?: React.ReactNode };

/** Every element in the tree the component returns, depth first. */
function elements(node: React.ReactNode): Array<React.ReactElement<Props>> {
  if (!React.isValidElement<Props>(node)) return [];
  const kids = React.Children.toArray(node.props.children);
  return [node, ...kids.flatMap(elements)];
}

function render(dirty: boolean | undefined) {
  const onCancel = vi.fn();
  const tree = (EditorDialog as unknown as (p: Record<string, unknown>) => React.ReactElement<Props>)({
    visible: true,
    title: 'New grading scheme',
    onSave: vi.fn(),
    onCancel,
    dirty,
    children: null,
  });
  const all = elements(tree);
  const named = (name: string) => all.filter((e) => (e.type as { displayName?: string }).displayName === name);
  const modal = named('Modal')[0];
  const pressables = named('Pressable');
  const backdrop = pressables[0];
  const cancel = pressables.find((p) => elements(p).some((e) => e.props.children === 'Cancel'))!;
  return {
    onCancel,
    back: () => (modal.props.onRequestClose as () => void)(),
    tapBackdrop: () => (backdrop.props.onPress as () => void)(),
    tapCancel: () => (cancel.props.onPress as () => void)(),
  };
}

beforeEach(() => alertSpy.mockClear());

describe('EditorDialog leaving with work in it', () => {
  it.each(['back', 'tapBackdrop', 'tapCancel'] as const)('asks before %s when something changed, and closes nothing', (way) => {
    const dialog = render(true);
    dialog[way]();
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('Discard your changes?');
    expect(dialog.onCancel).not.toHaveBeenCalled();
  });

  it('closes when the teacher chooses Discard, and stays on Keep editing', () => {
    const dialog = render(true);
    dialog.back();
    const buttons = alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => void }>;
    expect(buttons.find((b) => b.text === 'Keep editing')?.onPress).toBeUndefined();
    expect(dialog.onCancel).not.toHaveBeenCalled();
    buttons.find((b) => b.text === 'Discard')!.onPress!();
    expect(dialog.onCancel).toHaveBeenCalledTimes(1);
  });

  it.each([false, undefined])('closes at once when nothing changed (dirty=%s)', (dirty) => {
    for (const way of ['back', 'tapBackdrop', 'tapCancel'] as const) {
      const dialog = render(dirty);
      dialog[way]();
      expect(dialog.onCancel).toHaveBeenCalledTimes(1);
    }
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
