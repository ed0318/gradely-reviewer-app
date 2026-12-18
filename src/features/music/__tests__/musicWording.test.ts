import { describe, expect, it } from 'vitest';
import { describeExamMusicState, describeFileRefusal, describeHeaderMusic, describeLinkRefusal, describeMusicSummary, describeRefusals, describeTrackSubtitle, nextRepeatMode } from '../musicWording';

describe('the Settings summary', () => {
  it('says Off, or how many tracks are on', () => {
    expect(describeMusicSummary(false, 4)).toBe('Off');
    expect(describeMusicSummary(true, 1)).toBe('On · 1 track');
    expect(describeMusicSummary(true, 4)).toBe('On · 4 tracks');
  });
});

describe('a track row', () => {
  it('marks a track that could not play in words, not only colour', () => {
    expect(describeTrackSubtitle({ kind: 'file', hasFailed: true, isOffline: false })).toEqual({ text: 'Cannot play', isProblem: true });
  });

  it('tells a link its need for the internet only while offline', () => {
    expect(describeTrackSubtitle({ kind: 'link', hasFailed: false, isOffline: true }).text).toBe('Needs internet');
    expect(describeTrackSubtitle({ kind: 'link', hasFailed: false, isOffline: false }).text).toBe('Link');
  });

  it('gives a song its size when it is known', () => {
    expect(describeTrackSubtitle({ kind: 'file', hasFailed: false, isOffline: false, sizeText: '4.2 MB' }).text).toBe('On this phone · 4.2 MB');
    expect(describeTrackSubtitle({ kind: 'builtin', hasFailed: false, isOffline: false }).text).toBe('Built-in piano');
  });
});

describe('refusals', () => {
  it('use the copy doc wording', () => {
    expect(describeFileRefusal({ name: 'big', reason: 'too_big' })).toBe('“big” is over 25 MB. Pick a smaller file.');
    expect(describeFileRefusal({ name: 'x', reason: 'too_many' })).toBe('You can add up to 30 songs from your phone. Remove one to add another.');
    expect(describeLinkRefusal({ ok: false, reason: 'not_https' })).toBe('The link must start with https://. Links that start with http:// cannot be used.');
    expect(describeLinkRefusal({ ok: false, reason: 'list_full' })).toBe('Your list is full (100 tracks). Remove one to add another.');
  });

  it('show three files and then "and N more"', () => {
    const refusals = Array.from({ length: 5 }, (_, index) => ({ name: `f${index}`, reason: 'too_big' as const }));
    const lines = describeRefusals(refusals);
    expect(lines).toHaveLength(4);
    expect(lines[3]).toBe('and 2 more');
  });
});

describe('the exam header', () => {
  const base = { isTurnedOffForThisExam: false, isNothingPlayable: false, isPlaying: false, isLoading: false };
  it('reads one of five states, each in words', () => {
    expect(describeExamMusicState({ ...base, isPlaying: true })).toBe('playing');
    expect(describeExamMusicState(base)).toBe('paused');
    expect(describeExamMusicState({ ...base, isLoading: true })).toBe('loading');
    expect(describeExamMusicState({ ...base, isNothingPlayable: true })).toBe('nothing');
    expect(describeExamMusicState({ ...base, isTurnedOffForThisExam: true, isPlaying: true })).toBe('off');
    expect(describeHeaderMusic('playing')).toBe('Music player, playing');
    expect(describeHeaderMusic('off')).toBe('Music player, off for this exam');
  });
});

describe('repeat', () => {
  it('cycles off, all, one', () => {
    expect(nextRepeatMode('off')).toBe('all');
    expect(nextRepeatMode('all')).toBe('one');
    expect(nextRepeatMode('one')).toBe('off');
  });
});
