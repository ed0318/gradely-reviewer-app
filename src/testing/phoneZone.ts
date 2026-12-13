import { afterEach, beforeEach } from 'vitest';

/**
 * Sets the phone's own time zone for the tests in a file (Node reads `TZ` as it
 * is assigned) and puts it back after each one. The app must not care which.
 */
export function pinPhoneZone(zone: string): void {
  let previous: string | undefined;
  beforeEach(() => {
    previous = process.env.TZ;
    process.env.TZ = zone;
  });
  afterEach(() => {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  });
}
