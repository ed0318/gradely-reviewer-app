import type { SignInResult } from './actions';

/** A code was mailed and the person is not signed in yet: the "Enter your code" screen is next. */
export type PendingVerification = { kind: 'needsVerification'; email: string };

export function isPendingVerification(result: SignInResult | PendingVerification | null): result is PendingVerification {
  return result !== null && 'kind' in result && result.kind === 'needsVerification';
}
