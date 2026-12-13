import { describe, expect, it } from 'vitest';
import type { AdBonus, AdStatus } from '@/api/pointAds';
import { describeAdsLeft, describeAdsLeftShare, describeBonusBlockLabel, describeBonusProgress, describeCapped, describeEarnView, describeNextAd, describeStatusCardLabel, describeWatchLabel } from '../earnView';
import { IDLE, type AdFlowState } from '../ads/rewardedAdFlow';

const MANILA = 'Asia/Manila';
const BONUS: AdBonus = { adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 37 };
const STATUS: AdStatus = {
  enabled: true,
  reason: null,
  unitsPerAd: 2,
  adsPerWindow: 10,
  windowHours: 12,
  adsLeft: 10,
  nextSlotAt: null,
  canWatch: true,
  balanceUnits: 568,
  sendableUnits: 568,
  bonus: BONUS,
};
const CAPPED: AdStatus = { ...STATUS, adsLeft: 0, reason: 'window_cap', canWatch: false, nextSlotAt: '2026-12-07T12:00:00Z' };
const flow = (phase: AdFlowState['phase'], over: Partial<AdFlowState> = {}): AdFlowState => ({ ...IDLE, phase, ...over });

describe('earn words (Copy (final))', () => {
  it('reads the amounts from the server: 2 units is 0.5 points, never "0.5 point"', () => {
    expect(describeWatchLabel(2)).toBe('Watch an ad · +0.5 points');
    expect(describeWatchLabel(4)).toBe('Watch an ad · +1 point');
    expect(describeAdsLeft(7, 10)).toBe('7 of 10 ads left');
    expect(describeAdsLeft(1, 10)).toBe('1 of 10 ads left');
  });

  it('names the next ad in Manila time, whatever the phone says', () => {
    expect(describeNextAd('2026-12-07T12:00:00Z', false, MANILA)).toBe('One more ad at 8:00 PM.');
    expect(describeNextAd('2026-12-07T12:00:00Z', true, MANILA)).toBe('Next ad at 8:00 PM.');
    expect(describeNextAd(null, true, MANILA)).toBe('');
    expect(describeCapped(10, '2026-12-07T12:00:00Z', MANILA)).toBe('You have watched 10 ads. Your next ad is at 8:00 PM.');
  });

  it('never says round, reset or every 12 hours', () => {
    const view = describeEarnView(flow('capped'), CAPPED, 568, MANILA);
    expect(JSON.stringify(view).toLowerCase()).not.toMatch(/round|reset|every 12/);
  });

  it('draws the bar from the ads left, never above or below', () => {
    expect(describeAdsLeftShare(10, 10)).toBe(1);
    expect(describeAdsLeftShare(0, 10)).toBe(0);
    expect(describeAdsLeftShare(0, 0)).toBe(0);
  });

  it('writes the bonus progress in Ed\'s format, with every number from the server', () => {
    expect(describeBonusProgress(BONUS)).toBe('37 of 100 in the last 5 days');
    expect(describeBonusProgress({ ...BONUS, adsCounted: 0 })).toBe('0 of 100 in the last 5 days');
    expect(describeBonusProgress({ ...BONUS, adsRequired: 80, periodHours: 168 })).toBe('37 of 80 in the last 7 days');
    expect(describeBonusBlockLabel(BONUS)).toBe('Bonus. 37 of 100 ads in the last 5 days. Watch 100 ads in any 5 days for 5 more points.');
    expect(describeBonusBlockLabel({ ...BONUS, bonusUnits: 4 })).toContain('for 1 more point.');
  });

  it('labels the status card without the bonus, and leaves out the next-ad line at 10 of 10', () => {
    expect(describeStatusCardLabel(STATUS)).toBe('Each finished ad is +0.5 points. 10 of 10 ads left.');
    expect(describeStatusCardLabel({ ...STATUS, adsLeft: 7, nextSlotAt: '2026-12-07T12:00:00Z' })).toContain('7 of 10 ads left. One more ad at');
  });
});

describe('each phase of the Earn screen', () => {
  it('idle: the Watch button with its reward, no note, the bonus line above it', () => {
    expect(describeEarnView(flow('idle'), STATUS, 568)).toEqual({
      note: null,
      footer: { kind: 'button', label: 'Watch an ad · +0.5 points', accessibilityLabel: 'Watch an ad to earn 0.5 points', isBusy: false, isDisabled: false },
      bonusLine: 'Bonus: 37 of 100 in the last 5 days',
      canReportAd: false,
    });
  });

  it('with the bonus off the footer has no bonus line', () => {
    expect(describeEarnView(flow('idle'), { ...STATUS, bonus: null }, 568).bonusLine).toBeNull();
  });

  it('the bonus line stays above every footer state, including Try again and the cap', () => {
    for (const view of [describeEarnView(flow('noFill'), STATUS, 568), describeEarnView(flow('capped'), CAPPED, 568, MANILA)]) {
      expect(view.bonusLine).toBe('Bonus: 37 of 100 in the last 5 days');
    }
  });

  it('loading: a busy button; showing: a disabled one', () => {
    expect(describeEarnView(flow('loading'), STATUS, 568).footer).toMatchObject({ kind: 'button', isBusy: true });
    expect(describeEarnView(flow('showing'), STATUS, 568).footer).toMatchObject({ kind: 'button', isDisabled: true });
  });

  it('confirming: "Adding your points…"; slow: "on the way"', () => {
    expect(describeEarnView(flow('confirming'), STATUS, 568)).toMatchObject({ note: { text: 'Adding your points…' }, footer: { label: 'Adding your points…', isBusy: true } });
    expect(describeEarnView(flow('slow'), STATUS, 568)).toMatchObject({ note: { text: 'Your points are on the way. They will appear here on their own.' }, footer: { isDisabled: true } });
  });

  it('granted: the points and the new balance, as a saved message, and the ad can be reported', () => {
    const view = describeEarnView(flow('granted', { unitsGained: 2 }), { ...STATUS, adsLeft: 9, balanceUnits: 570 }, 570);
    expect(view.note).toEqual({ icon: 'check', tone: 'saved', text: '+0.5 points. You have 142.5 points.' });
    expect(view.footer).toMatchObject({ kind: 'button', isDisabled: false });
    expect(view.canReportAd).toBe(true);
  });

  it('granted with the bonus: Galing, both amounts from the server', () => {
    const view = describeEarnView(flow('granted', { unitsGained: 2, bonusUnitsGained: 20 }), STATUS, 592);
    expect(view.note?.text).toBe('Galing! +0.5 points, and +5 points bonus for 100 ads. You have 148 points.');
    expect(describeEarnView(flow('granted', { unitsGained: 2, bonusUnitsGained: 20 }), STATUS, null).note?.text).toBe('Galing! +0.5 points, and +5 points bonus for 100 ads.');
  });

  it('granted below zero: the amount is said as minus, with the unit word of its size', () => {
    const note = (balanceUnits: number) => describeEarnView(flow('granted', { unitsGained: 2 }), STATUS, balanceUnits).note?.text;
    expect(note(-4)).toBe('+0.5 points. You have minus 1 point.');
    expect(note(-1)).toBe('+0.5 points. You have minus 0.25 points.');
    expect(note(0)).toBe('+0.5 points. You have 0 points.');
  });

  it('the tenth ad granted: the note stays and the button gives way to the cap', () => {
    const view = describeEarnView(flow('granted', { unitsGained: 2 }), CAPPED, 588, MANILA);
    expect(view.note?.tone).toBe('saved');
    expect(view.footer).toEqual({ kind: 'capped', text: 'You have watched 10 ads. Your next ad is at 8:00 PM.' });
  });

  it('closed early, no ad ready, offline, consent: a note and Try again where there is something to retry', () => {
    expect(describeEarnView(flow('closedEarly'), STATUS, 568)).toMatchObject({ note: { text: 'You closed the ad before the end, so no points this time.' }, canReportAd: true });
    expect(describeEarnView(flow('noFill'), STATUS, 568)).toMatchObject({ note: { text: 'No ad is ready right now. Try again in a minute.' }, footer: { label: 'Try again' }, canReportAd: false });
    expect(describeEarnView(flow('offline'), STATUS, 568)).toMatchObject({ note: { icon: 'wifi', text: 'Ads need the internet. You are offline.' }, footer: { label: 'Try again' } });
    expect(describeEarnView(flow('consentNeeded'), STATUS, 568).note).toEqual({ icon: 'info', tone: 'neutral', text: 'Ads need your OK first. Tap Watch an ad to see your choices again.' });
  });

  it('capped by the server: the footer says so, with no note', () => {
    expect(describeEarnView(flow('capped'), CAPPED, 568, MANILA)).toMatchObject({ note: null, footer: { kind: 'capped', text: 'You have watched 10 ads. Your next ad is at 8:00 PM.' } });
  });

  it('errors: the server-trouble line, and the throttle line', () => {
    expect(describeEarnView(flow('error', { reason: 'server_error' }), STATUS, 568)).toMatchObject({ note: { tone: 'danger', text: 'Something went wrong on our side. Try again in a minute.' }, footer: { label: 'Try again' } });
    expect(describeEarnView(flow('error', { reason: 'throttled' }), STATUS, 568).note?.text).toBe('Too many tries. Wait a minute, then try again.');
  });

  it('gave up after a minute: a calm note and the Watch button free again', () => {
    const view = describeEarnView(flow('idle', { reason: 'gave_up' }), STATUS, 568);
    expect(view.note?.tone).toBe('neutral');
    expect(view.note?.text).toBe('Your points have not shown yet. If the ad counted, they will be added to your balance when they arrive. You can leave this screen.');
    expect(view.footer).toMatchObject({ kind: 'button', isDisabled: false });
  });
});

describe('Google\'s consent step failing', () => {
  it('is said calmly, as "no ad is ready", never as our server\'s trouble', () => {
    const view = describeEarnView(flow('error', { reason: 'consent_error' }), STATUS, 568);
    expect(view.note).toEqual({ icon: 'info', tone: 'neutral', text: 'No ad is ready right now. Try again in a minute.' });
    expect(view.footer).toMatchObject({ label: 'Try again' });
  });
});
