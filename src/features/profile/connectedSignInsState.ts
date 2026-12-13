import type { LinkProvider, SignInLink } from '@/api/signInLinks';
import { linkedNote } from './signInLinkCopy';
import type { LinkOutcome } from './signInLinkOutcome';

export type LinkNote = { tone: 'success' | 'error'; text: string };

export type ConnectedState = {
  status: 'loading' | 'ready' | 'offline' | 'error';
  links: SignInLink[];
  /** The provider whose link is running; the other row's button waits. */
  linking: LinkProvider | null;
  /** A line under the rows: what just happened, when it needs no answer. */
  note: LinkNote | null;
  /** A refusal that gets its own dialog, with one way out. */
  dialog: { title: string; body: string } | null;
  /** The other account is empty: waiting for the student's yes or no. */
  move: { provider: LinkProvider; moveToken: string } | null;
};

export const INITIAL_STATE: ConnectedState = { status: 'loading', links: [], linking: null, note: null, dialog: null, move: null };

/** What a link's ending changes. A linked answer is the whole list, so the screen updates in place. */
export function patchForOutcome(outcome: LinkOutcome): Partial<ConnectedState> {
  switch (outcome.kind) {
    case 'linked':
      return { status: 'ready', links: outcome.links, linking: null, note: { tone: 'success', text: linkedNote(outcome.provider) } };
    case 'cancelled':
      return { linking: null };
    case 'move':
      return { linking: null, move: { provider: outcome.provider, moveToken: outcome.moveToken } };
    case 'notice':
      return outcome.title
        ? { linking: null, dialog: { title: outcome.title, body: outcome.body } }
        : { linking: null, note: { tone: 'error', text: outcome.body } };
  }
}
