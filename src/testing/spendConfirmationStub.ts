/**
 * Test-only: the "Ask before using points" step skipped, for the tests of hooks and screens that are not about it:
 * `ask` starts at once. Use with
 * `vi.mock('@/features/exams/hooks/useSpendConfirmation', () => import('@/testing/spendConfirmationStub'))`.
 */
export const useSpendConfirmation = () => ({
  request: null,
  ask: (_kind: string, _itemCount: number, start: () => void) => start(),
  confirm: () => undefined,
  cancel: () => undefined,
});
