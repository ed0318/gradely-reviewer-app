/** A moment after the slot frees, so the server has surely let it go when it is asked. */
export const SLOT_READ_GRACE_MS = 1_000;

/** When the clock says the slot is already free but the server still says capped: ask again no sooner than this. */
export const STILL_CAPPED_RETRY_MS = 30_000;

/**
 * How long to wait before asking the server again, or null when there is nothing to wait for: an ad is still free, no
 * time is known, or it cannot be read. A time the server's clock says has passed (the server is slow to free it, or the clock was just corrected) waits `STILL_CAPPED_RETRY_MS`, so a capped answer is asked about again without spinning. The wait only decides when to
 * ask; the server alone says whether an ad can be watched.
 */
export function msUntilSlotFrees(adsLeft: number | null, nextSlotAt: string | null, nowMs: number): number | null {
  if (adsLeft === null || adsLeft > 0 || !nextSlotAt) return null;
  const at = Date.parse(nextSlotAt);
  if (Number.isNaN(at)) return null;
  const wait = at - nowMs;
  return wait > 0 ? wait + SLOT_READ_GRACE_MS : STILL_CAPPED_RETRY_MS;
}
