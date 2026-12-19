import type { AccountUser, Registration } from '@/api/auth';

/**
 * Test-only: sign up in the dummy server and enter the code, so a test that only needs a signed-in new account gets one
 * (sign-up alone now signs nobody in). Imports `@/api/auth` when called, so it follows the test's `vi.resetModules()`.
 */
export async function registerConfirmed(registration: Registration): Promise<AccountUser> {
  const { register, verifyEmail } = await import('@/api/auth');
  const outcome = await register(registration);
  if (outcome.kind === 'signedIn') return outcome.user;
  return verifyEmail(outcome.email, '123456');
}
