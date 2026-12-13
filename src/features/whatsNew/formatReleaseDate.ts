const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/**
 * "2026-12-13" becomes "13 Dec 2026". It is a calendar day, read as written: no Date object, so neither the phone's
 * zone nor its language can move it. Anything that is not a real day comes back unchanged.
 */
export function formatReleaseDate(ymd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return ymd;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const isRealDay = month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
  return isRealDay ? `${day} ${MONTHS[month - 1]} ${year}` : ymd;
}
