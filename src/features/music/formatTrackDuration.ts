/**
 * A track's length for its row: m:ss, or h:mm:ss from an hour on ("3:12", "1:02:07"). Rounded to the nearest second.
 * Null when the length is not known (or not a positive number), so the row shows nothing rather than "0:00".
 */
export function formatTrackDuration(durationMs: number | undefined): string | null {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs <= 0) return null;
  const totalSeconds = Math.round(durationMs / 1000);
  if (totalSeconds < 1) return null;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}
