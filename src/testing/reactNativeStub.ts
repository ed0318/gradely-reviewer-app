import { vi } from 'vitest';

/**
 * Test-only: the parts of `react-native` the feature hooks and components use, for Node.
 * Use with `vi.mock('react-native', () => import('@/testing/reactNativeStub'))`.
 * Components are named stand-ins that draw nothing; their props are read back from the element tree.
 */
const stand = (name: string) => Object.assign(() => null, { displayName: name });

export const View = stand('View');
export const Text = stand('Text');
export const Pressable = stand('Pressable');
export const ScrollView = stand('ScrollView');
export const TextInput = stand('TextInput');
export const Modal = stand('Modal');
export const ActivityIndicator = stand('ActivityIndicator');
export const KeyboardAvoidingView = stand('KeyboardAvoidingView');

export const StyleSheet = { create: <T>(styles: T): T => styles, absoluteFill: {}, hairlineWidth: 1 };
export const Platform = { OS: 'android' as 'android' | 'ios', select: <T>(options: { android?: T; ios?: T; default?: T }) => options.android ?? options.default };
export const Alert = { alert: vi.fn() };
export const AccessibilityInfo = { announceForAccessibility: vi.fn(), setAccessibilityFocus: vi.fn() };
export const Keyboard = { dismiss: vi.fn() };
export const Share = { share: vi.fn(async (_content: { message: string; title?: string }) => ({ action: 'sharedAction' })) };
let fontScale = 1;
/** The phone's text size setting: 1 is normal, above 1.3 is large text. */
export function setFontScale(scale: number): void {
  fontScale = scale;
}
export const useWindowDimensions = () => ({ width: 390, height: 844, scale: 3, fontScale });
export const Dimensions = { get: () => ({ width: 390, height: 844, scale: 3, fontScale }) };
export const findNodeHandle = vi.fn(() => null);

const appStateListeners = new Set<(state: string) => void>();
export const AppState = {
  currentState: 'active',
  addEventListener: vi.fn((_type: string, listener: (state: string) => void) => {
    appStateListeners.add(listener);
    return { remove: () => appStateListeners.delete(listener) };
  }),
};

/** The app comes to the front (`active`) or goes to the background. */
export function emitAppState(state: 'active' | 'background'): void {
  for (const listener of [...appStateListeners]) listener(state);
}

export function countAppStateListeners(): number {
  return appStateListeners.size;
}

/** Alert buttons, as the last `Alert.alert` call passed them. */
export function lastAlertButtons(): Array<{ text: string; style?: string; onPress?: () => void }> {
  const calls = Alert.alert.mock.calls;
  return (calls[calls.length - 1]?.[2] as Array<{ text: string; style?: string; onPress?: () => void }> | undefined) ?? [];
}
