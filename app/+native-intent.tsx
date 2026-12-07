import { stashAppleReturn } from '@/features/account/appleWeb/appleReturnStash';
import { APPLE_RETURN_URL } from '@/features/account/appleWeb/appleWebReturn';

/**
 * Keeps the link back from Apple's page out of the router.
 *
 * `gradely-reviewer://auth/apple` is not a screen. Left alone, the router would try to open it and show a
 * not-found screen over the sign-in the person is on.
 *
 * - App already running: the sign-in that opened the browser is listening for this same link and finishes from
 *   it. The link is kept as a spare for the case where Android reports the browser closing first.
 * - App was killed while the browser was open: the new process opens on the sign-in screen, which finishes the
 *   trip from the kept link.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!path.startsWith(APPLE_RETURN_URL)) return path;

  stashAppleReturn(path);
  // Null means "do not navigate" for a link that arrives while the app runs.
  return initial ? '/sign-in' : null;
}
