import { SERVER_TIME_ZONE } from '@/lib/manilaDay';
import { formatClockTime, readDateParts } from '../pointWords';

/**
 * "Report this ad" (spec D12; Apple 2.5.18 wants a way to report an ad from inside the app): a `mailto:` draft to
 * support with the date and time filled in. Nothing about the ad is read from the SDK.
 */
export const REPORT_AD_EMAIL = 'support@gradely.ph';
export const REPORT_AD_SUBJECT = 'Report an ad in Gradely Reviewer';

/** Every time shown for ads is the Philippines', whatever the phone's own zone says. */
export const AD_TIME_ZONE = SERVER_TIME_ZONE;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "13 Dec 2026, 8:15 PM", in Manila. */
export function formatReportDateTime(at: Date, timeZone: string = AD_TIME_ZONE): string {
  const { year, month, day } = readDateParts(at, timeZone);
  return `${day} ${MONTHS[month - 1]} ${year}, ${formatClockTime(at.toISOString(), timeZone)}`;
}

/** The mail draft: the last line is left empty for the student to say what was wrong. */
export function buildReportAdMailto(at: Date, timeZone: string = AD_TIME_ZONE): string {
  const body = [
    'Hello Gradely,',
    '',
    'I want to report an ad I saw in Gradely Reviewer.',
    '',
    `Date and time: ${formatReportDateTime(at, timeZone)}`,
    '',
    'What was wrong with the ad:',
    '',
  ].join('\n');
  return `mailto:${REPORT_AD_EMAIL}?subject=${encodeURIComponent(REPORT_AD_SUBJECT)}&body=${encodeURIComponent(body)}`;
}
