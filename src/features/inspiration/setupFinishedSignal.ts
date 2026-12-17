/**
 * Setup has just finished on this phone, and the tour is about to welcome the person: the daily inspiration
 * steps aside for that one open (the tour wins). Set by the setup screen, read once by the card's host.
 */
let isSetupJustFinished = false;

export function markSetupJustFinished(): void {
  isSetupJustFinished = true;
}

/** True once after `markSetupJustFinished`, then false again. */
export function consumeSetupJustFinished(): boolean {
  const was = isSetupJustFinished;
  isSetupJustFinished = false;
  return was;
}
