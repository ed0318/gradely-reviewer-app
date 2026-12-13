import type { LinkProvider } from './signInLinks';

/**
 * The move offer inside a 409 `identity_taken` body (`data`), or null when it carries none. snake_case ends here.
 * Apart from `signInLinks` so that reading it pulls in no network code.
 */
export function readMoveOffer(data: unknown, fallback: LinkProvider): { provider: LinkProvider; moveToken: string } | null {
  if (typeof data !== 'object' || data === null) return null;
  const { can_move: canMove, move_token: moveToken, provider } = data as Record<string, unknown>;
  if (canMove !== true || typeof moveToken !== 'string' || moveToken === '') return null;
  return { provider: provider === 'apple' || provider === 'google' ? provider : fallback, moveToken };
}
