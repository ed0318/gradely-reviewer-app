import { manilaParts } from '@/lib/manilaDay';

export const BACKUP_EXTENSION = 'reviewer';

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * `2026-12-17T18:48:09.000Z` as `2026-12-18-02-48-09`: the Manila wall clock, as every time in the app is.
 * Files named before this change carry the UTC stamp; nothing reads the stamp back (the list is ordered by
 * the date in each file's header), so old and new names sit side by side.
 */
export function toFileStamp(createdAt: string): string {
  const at = Date.parse(createdAt);
  if (Number.isNaN(at)) return createdAt.slice(0, 19).replace(/[:T]/g, '-');
  const { year, month, day, hour, minute } = manilaParts(at);
  const second = new Date(at).getUTCSeconds();
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}-${pad2(hour)}-${pad2(minute)}-${pad2(second)}`;
}

export const buildBackupName = (createdAt: string) => `gradely-reviewer-backup-${toFileStamp(createdAt)}.${BACKUP_EXTENSION}`;
