import { describe, expect, it } from 'vitest';
import type { AdStatus } from '@/api/pointAds';
import { describeAdsLeft, describeAdsLeftShare, describeCapped, describeEarnView, describeWatchLabel } from '../earnView';
import type { AdFlowState } from '../ads/rewardedAdFlow';

const MANILA = 'Asia/Manila';
const STATUS: AdStatus = {
  enabled: true,
  reason: null,
  unitsPerAd: 4,
  adsPerWindow: 7,
  windowHours: 12,
  adsLeft: 7,
  nextResetAt: '2026-12-07T04:00:00Z',
  canWatch: true,
  balanceUnits: 568,
  sendableUnits: 568,
};
const flow = (phase: AdFlowState['phase'], over: Partial<AdFlowState> = {}): AdFlowState => ({ phase, unitsGained: null, reason: null, ...over });

describe('earn words', () => {
  it('reads the button, the count and the cap in the copy deck\'s words', () => {
    expect(describeWatchLabel(4)).toBe('Watch an ad · +1 point');
    expect(describeWatchLabel(1)).toBe('Watch an ad · +0.25 points');
    expect(describeAdsLeft(7, 7)).toBe('7 of 7 ads left this round');
    expect(describeAdsLeft(1, 7)).toBe('1 ad left this round');
    expect(describeCapped(7, '2026-12-07T04:00:00Z', MANILA)).toBe("You have watched this round's 7 ads. More at 12:00 PM.");
    expect(describeCapped(7, '2026-12-07T16:00:00Z', MANILA)).toBe("You have watched this round's 7 ads. More at 12:00 AM.");
  });

  it('draws the bar from the ads left, never above or below', () => {
    expect(describeAdsLeftShare(7, 7)).toBe(1);
    expect(describeAdsLeftShare(0, 7)).toBe(0);
    expect(describeAdsLeftShare(0, 0)).toBe(0);
  });
});

describe('each phase of the Earn screen', () => {
  it('idle: the Watch button with its reward, no note', () => {
    expect(describeEarnView(flow('idle'), STATUS, 568)).toEqual({
      note: null,
      footer: { kind: 'button', label: 'Watch an ad · +1 point', accessibilityLabel: 'Watch an ad to earn 1 point', isBusy: false, isDisabled: false },
    });
  });

  it('loading: a busy button; showing: a disabled one', () => {
    expect(describeEarnView(flow('loading'), STATUS, 568).footer).toMatchObject({ kind: 'button', isBusy: true });
    expect(describeEarnView(flow('showing'), STATUS, 568).footer).toMatchObject({ kind: 'button', isDisabled: true });
  });

  it('confirming: "Adding your point…"; slow: "on its way"', () => {
    expect(describeEarnView(flow('confirming'), STATUS, 568)).toMatchObject({ note: { text: 'Adding your point…' }, footer: { isBusy: true } });
    expect(describeEarnView(flow('slow'), STATUS, 568)).toMatchObject({ note: { text: 'Your point is on its way. It will show here by itself.' }, footer: { isDisabled: true } });
  });

  it('granted: the point and the new balance, as a saved message', () => {
    const view = describeEarnView(flow('granted', { unitsGained: 4 }), { ...STATUS, adsLeft: 6, balanceUnits: 572 }, 572);
    expect(view.note).toEqual({ icon: 'check', tone: 'saved', text: '+1 point. You have 143 points.' });
    expect(view.footer).toMatchObject({ kind: 'button', isDisabled: false });
  });

  it('granted below zero: the amount is said as minus, with the unit word of its size', () => {
    const note = (balanceUnits: number) => describeEarnView(flow('granted', { unitsGained: 4 }), STATUS, balanceUnits).note?.text;
    expect(note(-4)).toBe('+1 point. You have minus 1 point.');
    expect(note(-1)).toBe('+1 point. You have minus 0.25 points.');
    expect(note(-161)).toBe('+1 point. You have minus 40.25 points.');
    expect(note(0)).toBe('+1 point. You have 0 points.');
  });

  it('the seventh ad granted: the note stays and the button gives way to the cap', () => {
    const view = describeEarnView(flow('granted', { unitsGained: 4 }), { ...STATUS, adsLeft: 0, reason: 'window_cap', canWatch: false }, 596, MANILA);
    expect(view.note?.tone).toBe('saved');
    expect(view.footer).toEqual({ kind: 'capped', text: "You have watched this round's 7 ads. More at 12:00 PM." });
  });

  it('closed early, no ad ready, offline: a note and Try again where there is something to retry', () => {
    expect(describeEarnView(flow('closedEarly'), STATUS, 568).note?.text).toBe('You closed the ad before the end, so no point this time.');
    expect(describeEarnView(flow('noFill'), STATUS, 568)).toMatchObject({ note: { text: 'No ad is ready right now. Try again in a minute.' }, footer: { label: 'Try again' } });
    expect(describeEarnView(flow('offline'), STATUS, 568)).toMatchObject({ note: { icon: 'wifi', text: 'Ads need the internet. You are offline.' }, footer: { label: 'Try again' } });
  });

  it('capped by the server: the footer says so, with no note', () => {
    const view = describeEarnView(flow('capped'), { ...STATUS, adsLeft: 0, reason: 'window_cap', canWatch: false }, 568, MANILA);
    expect(view).toEqual({ note: null, footer: { kind: 'capped', text: "You have watched this round's 7 ads. More at 12:00 PM." } });
  });

  it('errors: the server-trouble line, and the throttle line', () => {
    expect(describeEarnView(flow('error', { reason: 'server_error' }), STATUS, 568)).toMatchObject({ note: { tone: 'danger', text: 'Something went wrong on our side. Try again in a minute.' }, footer: { label: 'Try again' } });
    expect(describeEarnView(flow('error', { reason: 'throttled' }), STATUS, 568).note?.text).toBe('Too many tries. Wait a minute, then try again.');
  });

  it('gave up after a minute: a calm note and the Watch button free again', () => {
    const view = describeEarnView(flow('idle', { reason: 'gave_up' }), STATUS, 568);
    expect(view.note?.tone).toBe('neutral');
    expect(view.note?.text).toContain('has not shown yet');
    expect(view.footer).toMatchObject({ kind: 'button', isDisabled: false });
  });
});
