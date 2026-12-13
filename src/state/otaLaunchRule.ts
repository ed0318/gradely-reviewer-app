/**
 * What the launch does about an update, as a plain rule so it can be tested:
 * whether the splash stays up, and whether to restart into the update now.
 * Only an empty phone on built-in code ever waits, and only until the wait
 * runs out.
 */
export function launchUpdateDecision(i: {
  builtIn: boolean;
  emptyPhone: boolean | null;
  timedOut: boolean;
  pending: boolean;
  busy: boolean;
  settled: boolean;
}): { hold: boolean; putInNow: boolean } {
  if (!i.builtIn || i.emptyPhone !== true || i.timedOut) return { hold: false, putInNow: false };
  return { hold: i.pending || i.busy || !i.settled, putInNow: i.pending };
}

/** What the launch learned about the phone: decided once, on the first answer, and never again. */
export type LaunchPhone = { decided: boolean; empty: boolean | null };

export const UNDECIDED_LAUNCH_PHONE: LaunchPhone = { decided: false, empty: null };

/**
 * An empty phone is a fact about the launch, not about the moment: someone
 * signed in at launch who signs out and back in later is still a phone with an
 * account, and is asked, never restarted quietly. So the first non-null answer
 * stays; later ones return the same object.
 */
export function settleLaunchPhone(previous: LaunchPhone, emptyPhone: boolean | null): LaunchPhone {
  if (previous.decided || emptyPhone === null) return previous;
  return { decided: true, empty: emptyPhone };
}
