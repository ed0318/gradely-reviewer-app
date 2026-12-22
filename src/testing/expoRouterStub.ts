import { vi } from 'vitest';
import * as hookHarness from './hookHarness';

/** Test-only: `expo-router` for Node. Use with `vi.mock('expo-router', () => import('@/testing/expoRouterStub'))`. */
export const router = { back: vi.fn(), push: vi.fn(), navigate: vi.fn(), replace: vi.fn(), dismissTo: vi.fn(), setParams: vi.fn(), canGoBack: vi.fn(() => true) };
export const useRouter = () => router;
export const usePathname = () => '/';

/** Forwarded when called, not re-exported: the harness may still be loading when this module is. */
export function useFocusEffect(effect: () => void | (() => void)): void {
  hookHarness.useFocusEffect(effect);
}

export function useIsFocused(): boolean {
  return hookHarness.useIsFocused();
}
