import { describe, expect, it } from 'vitest';
import {
  TOPIC_FIELD_EMPTY,
  TOPIC_FIELD_LABEL,
  TOPIC_FIELD_SEARCH,
  formatFilterAnnouncement,
  formatLoadingLabel,
  formatTopicCount,
  formatUnscoredBody,
} from '../weakSpotsFilterText';

describe('weak spots filter text', () => {
  it('has the three TOPIC field strings, final', () => {
    expect([TOPIC_FIELD_LABEL, TOPIC_FIELD_SEARCH, TOPIC_FIELD_EMPTY]).toEqual(['TOPIC', 'Search topics', 'No topic matches that.']);
  });

  it('counts attempts with the unit: 1 attempt, 2 and up attempts, a comma from 1,000', () => {
    expect(formatTopicCount(1)).toBe('1 attempt');
    expect(formatTopicCount(2)).toBe('2 attempts');
    expect(formatTopicCount(30)).toBe('30 attempts');
    expect(formatTopicCount(1250)).toBe('1,250 attempts');
  });

  it('announces a topic or all exams, "last 30" only from 30 attempts, "1 attempt" for one', () => {
    expect(formatFilterAnnouncement(42, 'Geometry')).toBe('Weak spots from Geometry, last 30 attempts');
    expect(formatFilterAnnouncement(30, 'Geometry')).toBe('Weak spots from Geometry, last 30 attempts');
    expect(formatFilterAnnouncement(29, 'Geometry')).toBe('Weak spots from Geometry, 29 attempts');
    expect(formatFilterAnnouncement(1, 'Geometry')).toBe('Weak spots from Geometry, 1 attempt');
    expect(formatFilterAnnouncement(55, null)).toBe('Weak spots from all your exams, last 30 attempts');
    expect(formatFilterAnnouncement(1, null)).toBe('Weak spots from all your exams, 1 attempt');
    expect(formatFilterAnnouncement(12, null)).toBe('Weak spots from all your exams, 12 attempts');
  });

  it('labels the skeleton with the topic, and plainly at All topics', () => {
    expect(formatLoadingLabel(null)).toBe('Loading weak spots');
    expect(formatLoadingLabel('Geometry')).toBe('Loading weak spots from Geometry');
  });

  it('names the topic in the nothing-scored body, and leaves it out at All topics', () => {
    expect(formatUnscoredBody('Geometry')).toBe('Your attempts in Geometry have no scored questions yet. Mark your essay answers and they show up here.');
    expect(formatUnscoredBody(null)).toBe('Your attempts have no scored questions yet. Mark your essay answers and they show up here.');
  });
});
