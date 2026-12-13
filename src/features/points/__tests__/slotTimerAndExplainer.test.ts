import { describe, expect, it, vi } from 'vitest';
import type { AdBonus } from '@/api/pointAds';
import { describeExplainerSteps } from '../ads/explainerSteps';
import { openReportAd, REPORT_AD_NO_MAIL_NOTE } from '../ads/openReportAd';
import { buildReportAdMailto, formatReportDateTime } from '../ads/reportAd';
import { msUntilSlotFrees, SLOT_READ_GRACE_MS, STILL_CAPPED_RETRY_MS } from '../slotTimer';

const BONUS: AdBonus = { adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 0 };
const NOW = Date.parse('2026-12-07T12:00:00Z');

describe('the slot timer', () => {
  it('waits until the slot frees, plus a moment, only while no ad is left', () => {
    expect(msUntilSlotFrees(0, '2026-12-07T12:30:00Z', NOW)).toBe(30 * 60_000 + SLOT_READ_GRACE_MS);
    expect(msUntilSlotFrees(3, '2026-12-07T12:30:00Z', NOW)).toBeNull();
    expect(msUntilSlotFrees(null, '2026-12-07T12:30:00Z', NOW)).toBeNull();
  });

  it('has nothing to wait for with no time or a bad time, and retries every 30 s when the phone says the time is past but the server still says capped (a fast phone clock)', () => {
    expect(msUntilSlotFrees(0, null, NOW)).toBeNull();
    expect(msUntilSlotFrees(0, 'soon', NOW)).toBeNull();
    expect(msUntilSlotFrees(0, '2026-12-07T11:00:00Z', NOW)).toBe(STILL_CAPPED_RETRY_MS);
    expect(msUntilSlotFrees(0, '2026-12-07T12:00:00Z', NOW)).toBe(STILL_CAPPED_RETRY_MS);
  });
});

describe('the explainer steps (Copy (final) section 6)', () => {
  it('reads every number from the server, with the bonus step before the keep step', () => {
    expect(describeExplainerSteps({ unitsPerAd: 2, adsPerWindow: 10, windowHours: 12, bonus: BONUS })).toEqual([
      'Watch an ad. It takes about 30 seconds and may play sound. Each finished ad is +0.5 points.',
      'Close it early and you get no points.',
      'You can watch 10 ads in any 12 hours. Each one frees up 12 hours after you watched it.',
      'Watch 100 ads in any 5 days and get a bonus of +5 points. Your count shows before every ad.',
      'Points from ads stay with you. They cannot be sent to anyone, and they never expire.',
    ]);
  });

  it('leaves the bonus step out when the bonus is off, and never says round', () => {
    const steps = describeExplainerSteps({ unitsPerAd: 4, adsPerWindow: 8, windowHours: 6, bonus: null });
    expect(steps).toHaveLength(4);
    expect(steps[0]).toContain('+1 point.');
    expect(steps[2]).toBe('You can watch 8 ads in any 6 hours. Each one frees up 6 hours after you watched it.');
    expect(steps.join(' ').toLowerCase()).not.toContain('round');
  });
});

describe('Report this ad', () => {
  const AT = new Date('2026-12-13T12:15:00Z');

  it('dates the draft in Manila time: 13 Dec 2026, 8:15 PM', () => {
    expect(formatReportDateTime(AT, 'Asia/Manila')).toBe('13 Dec 2026, 8:15 PM');
  });

  it('drafts an email to support with the final subject and body', () => {
    const url = buildReportAdMailto(AT, 'Asia/Manila');
    expect(url.startsWith('mailto:support@gradely.ph?subject=')).toBe(true);
    const query = new URLSearchParams(url.split('?')[1]);
    expect(query.get('subject')).toBe('Report an ad in Gradely Reviewer');
    expect(query.get('body')).toBe('Hello Gradely,\n\nI want to report an ad I saw in Gradely Reviewer.\n\nDate and time: 13 Dec 2026, 8:15 PM\n\nWhat was wrong with the ad:\n');
  });

  it('opens the draft, and says so (false) when the phone has no mail app', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const open = vi.fn(async () => undefined);
    expect(await openReportAd(open, AT)).toBe(true);
    expect(open).toHaveBeenCalledWith(expect.stringContaining('mailto:support@gradely.ph'));
    expect(await openReportAd(vi.fn(async () => Promise.reject(new Error('no app'))), AT)).toBe(false);
    expect(REPORT_AD_NO_MAIL_NOTE).toContain('support@gradely.ph');
  });
});
