import { serverNow } from '@/lib/serverClock';
import { buildReportAdMailto, REPORT_AD_EMAIL } from './reportAd';

/** What the student sees when no mail app opens: the address to write to by hand. */
export const REPORT_AD_NO_MAIL_NOTE = `No email app opened. You can write to ${REPORT_AD_EMAIL} instead.`;

/**
 * Opens the "Report this ad" mail draft, dated now (the server's time). Returns false when the phone has no mail app (or refuses), so the
 * screen can say so rather than do nothing. `openUrl` is `Linking.openURL` (injected so it is tested).
 */
export async function openReportAd(openUrl: (url: string) => Promise<unknown>, now: Date = new Date(serverNow())): Promise<boolean> {
  try {
    await openUrl(buildReportAdMailto(now));
    return true;
  } catch (error) {
    console.warn('[reviewer] the report-an-ad email could not be opened', error);
    return false;
  }
}
