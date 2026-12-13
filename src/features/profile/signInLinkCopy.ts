import { SUPPORT_EMAIL } from '@/config/site';
import type { LinkProvider } from '@/api/signInLinks';

/**
 * The words of Connected sign-ins. From docs/specs/reviewer-connected-sign-ins-copy.md; the key of each string is in
 * its name. Apple's own name for the account is "Apple Account" and Google's is "Google account": never "Apple ID".
 * The Reviewer says "log in" for the account and "sign-in" for the provider.
 */

export const PROVIDER_NAME: Record<LinkProvider, string> = { apple: 'Apple', google: 'Google' };

/** Stands without an article ("an Apple Account", "a Google account"), so none is written. */
export const PROVIDER_ACCOUNT: Record<LinkProvider, string> = { apple: 'Apple Account', google: 'Google account' };

export const LINK_COPY = {
  eyebrow: 'CONNECTED SIGN-INS',
  intro: 'Link Apple and Google to this account. Then each one opens this account, on iPhone or Android.',
  linked: 'Linked',
  notLinked: 'Not linked',
  link: 'Link',
  linking: 'Linking…',
  loading: 'Loading your sign-ins…',
  offline: 'Connect to the internet to see or change connected sign-ins.',
  loadError: 'Could not load your connected sign-ins.',
  retry: 'Try again',
  offlineTap: 'Connect to the internet, then try again.',
  throttle: 'Too many tries. Wait a minute, then try again.',
  signedOut: 'You were logged out. Log in again, then link.',
  inactive: 'That account is no longer active.',
  server: 'Something went wrong on our side. Try again in a minute.',
  generic: 'Something went wrong. Try again.',
  unavailable: 'Apple linking is not available right now. Try again later.',
  expiredApple: 'That Apple sign-in took too long. Try again.',
  close: 'Close',
} as const;

export const linkedNote = (provider: LinkProvider): string =>
  `${PROVIDER_NAME[provider]} linked. Continue with ${PROVIDER_NAME[provider]} now opens this account.`;

export const linkA11y = (provider: LinkProvider): string => `Link ${PROVIDER_NAME[provider]} to this account`;

export const linkedA11y = (provider: LinkProvider, email: string | null): string =>
  `${PROVIDER_NAME[provider]}, linked${email ? `, ${email}` : ''}`;

export const notLinkedA11y = (provider: LinkProvider): string => `${PROVIDER_NAME[provider]}, not linked`;

type Titled = { title: string; body: string };

export const takenNotice = (provider: LinkProvider): Titled => ({
  title: `This ${PROVIDER_ACCOUNT[provider]} cannot be linked`,
  body: `This ${PROVIDER_ACCOUNT[provider]} already has its own Gradely Reviewer account, so it cannot be linked here. Nothing was changed. If you do not need that account, log in to it, delete it in Settings → Profile → Delete my account, then link again. Deleting is permanent and its points are lost. If you bought points on it, write to ${SUPPORT_EMAIL} first.`,
});

export const takenChangedNotice: Titled = {
  title: 'That account changed',
  body: 'That Gradely Reviewer account changed since you last looked, so it was not deleted and nothing was linked.',
};

export const alreadyLinkedNotice = (provider: LinkProvider): Titled => ({
  title: 'This account is already linked',
  body: `This account is already connected to another ${PROVIDER_ACCOUNT[provider]}. Only one can be linked.`,
});

export const proofNotice = (provider: LinkProvider): Titled =>
  provider === 'google'
    ? {
        title: 'Google sign-in not confirmed',
        body: 'Could not confirm that Google sign-in. Choose your Google account again and try again.',
      }
    : { title: 'Apple sign-in not confirmed', body: 'Could not confirm that Apple sign-in. Try again.' };

export const moveExpiredNotice: Titled = {
  title: 'That took too long',
  body: 'Tap Link again to start over. Nothing was changed.',
};

export const moveCopy = (provider: LinkProvider) => ({
  title: `Delete the empty account and link ${PROVIDER_NAME[provider]} here?`,
  body: `This ${PROVIDER_ACCOUNT[provider]} has its own Gradely Reviewer account, and it is empty: no points used, nothing bought and setup never finished. Linking deletes that account for good, with its welcome points, then links ${PROVIDER_NAME[provider]} to this one.`,
  confirm: `Delete and link ${PROVIDER_NAME[provider]}`,
  cancel: 'Keep both',
});
