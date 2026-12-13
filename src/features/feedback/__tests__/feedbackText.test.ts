import { describe, expect, it } from 'vitest';
import { deviceDetails, deviceLine, feedbackMailto, FEEDBACK_KINDS, FEEDBACK_MAX, FEEDBACK_PROMPTS, isFeedbackSendable } from '../feedbackText';

describe('feedback kinds and prompts', () => {
  it('has the three kinds the server takes, with their words and a prompt each', () => {
    expect(FEEDBACK_KINDS).toEqual([
      { key: 'idea', label: 'An idea' },
      { key: 'problem', label: 'A problem' },
      { key: 'question', label: 'A question' },
    ]);
    expect(FEEDBACK_PROMPTS).toEqual({ idea: 'WHAT WOULD HELP?', problem: 'WHAT WENT WRONG?', question: 'WHAT WOULD YOU LIKE TO KNOW?' });
    expect(FEEDBACK_MAX).toBe(2000);
  });

  it('can be sent from 3 characters, once trimmed', () => {
    expect([' ab ', '', '   ', 'abc', ' abc '].map(isFeedbackSendable)).toEqual([false, false, false, true, true]);
  });
});

describe('deviceDetails', () => {
  it('reads an Android phone, putting the maker before a model that does not name it', () => {
    expect(deviceDetails({ os: 'android', version: 36, constants: { Release: '16', Brand: 'google', Model: 'Pixel 8' }, appVersion: '1.1', build: 12 })).toEqual({
      appVersion: '1.1',
      build: '12',
      os: 'Android',
      osVersion: '16',
      model: 'Google Pixel 8',
    });
    expect(deviceDetails({ os: 'android', version: 34, constants: { Brand: 'samsung', Model: 'Samsung SM-A15' }, appVersion: '1.1' }).model).toBe('Samsung SM-A15');
  });

  it('falls back to the API level on Android and names an iPhone or an iPad', () => {
    expect(deviceDetails({ os: 'android', version: 34, constants: {}, appVersion: '1.1' })).toMatchObject({ osVersion: '34', model: undefined, build: undefined });
    expect(deviceDetails({ os: 'ios', version: '19.0', constants: { osVersion: '19.1' }, appVersion: '1.1', build: '3' })).toEqual({ appVersion: '1.1', build: '3', os: 'iOS', osVersion: '19.1', model: 'iPhone' });
    expect(deviceDetails({ os: 'ios', version: '19.0', constants: { interfaceIdiom: 'pad' }, appVersion: '1.1' }).model).toBe('iPad');
  });

  it('keeps another system to its name and version', () => {
    expect(deviceDetails({ os: 'web', version: 1, constants: {}, appVersion: '1.1' })).toEqual({ appVersion: '1.1', os: 'web', osVersion: '1' });
  });
});

describe('deviceLine and feedbackMailto', () => {
  const device = { appVersion: '1.1', build: '12', os: 'Android', osVersion: '16', model: 'Google Pixel 8' };

  it('writes one line: app, system, model', () => {
    expect(deviceLine(device)).toBe('Gradely Reviewer 1.1 (12) · Android 16 · Google Pixel 8');
    expect(deviceLine({ appVersion: '1.1', os: 'iOS' })).toBe('Gradely Reviewer 1.1 · iOS');
  });

  it('opens a draft to the address, subject by kind, with the trimmed message and the phone line in the body', () => {
    const url = feedbackMailto('support@gradely.ph', 'question', '  How do I back up?  ', device);
    expect(url.startsWith('mailto:support@gradely.ph?subject=')).toBe(true);
    const [, query] = url.split('?');
    const params = new URLSearchParams(query);
    expect(params.get('subject')).toBe('Gradely Reviewer feedback: a question');
    expect(params.get('body')).toBe('How do I back up?\n\n—\nGradely Reviewer 1.1 (12) · Android 16 · Google Pixel 8');
  });

  it('names each kind in the subject', () => {
    const subject = (kind: 'idea' | 'problem' | 'question') => new URLSearchParams(feedbackMailto('a@b.c', kind, 'text', device).split('?')[1]).get('subject');
    expect([subject('idea'), subject('problem')]).toEqual(['Gradely Reviewer feedback: an idea', 'Gradely Reviewer feedback: a problem']);
  });
});
