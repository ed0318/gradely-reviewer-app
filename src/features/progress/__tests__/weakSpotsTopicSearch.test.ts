import { describe, expect, it } from 'vitest';
import { buildTopicComboOptions, matchTopicOptions } from '../weakSpotsTopicSearch';
import { ALL_TOPICS } from '../weakSpotsTopicFilter';

const OPTIONS = buildTopicComboOptions({
  allCount: 1300,
  topics: [
    { topicId: 't1', title: 'Señorita vocab, ... 📚', attemptCount: 42 },
    { topicId: 't2', title: 'Algebra  basics', attemptCount: 1 },
    { topicId: 't3', title: 'Geometry', attemptCount: 1250 },
  ],
});
const ids = (query: string) => matchTopicOptions(OPTIONS, query).map((option) => option.id);

describe('the topic field options', () => {
  it('lists All topics first, then the topics in the order given, each with "{n} attempts" as the hint', () => {
    expect(OPTIONS.map((option) => [option.id, option.label, option.sample])).toEqual([
      [ALL_TOPICS, 'All topics', '1,300 attempts'],
      ['t1', 'Señorita vocab, ... 📚', '42 attempts'],
      ['t2', 'Algebra  basics', '1 attempt'],
      ['t3', 'Geometry', '1,250 attempts'],
    ]);
  });

  it('has no blurb and no section', () => {
    expect(OPTIONS.every((option) => option.blurb === undefined && option.section === undefined)).toBe(true);
  });
});

describe('searching the topic titles', () => {
  it('finds a title ignoring case and accents', () => {
    expect(ids('senor')).toEqual(['t1']);
    expect(ids('SEÑ')).toEqual(['t1']);
    expect(ids('Señorita')).toEqual(['t1']);
  });

  it('trims the query and matches emoji and spaces as written', () => {
    expect(ids('  geometry  ')).toEqual(['t3']);
    expect(ids('vocab, ... 📚')).toEqual(['t1']);
    expect(ids('algebra  b')).toEqual(['t2']);
  });

  it('matches the title only, never the hint', () => {
    expect(ids('attempts')).toEqual([]);
    expect(ids('1,250')).toEqual([]);
  });

  it('finds All topics by its own title', () => {
    expect(ids('all')).toEqual([ALL_TOPICS]);
  });

  it('returns nothing for no match, and every option, in order, for an empty or blank query', () => {
    expect(ids('zzz')).toEqual([]);
    expect(ids('')).toEqual([ALL_TOPICS, 't1', 't2', 't3']);
    expect(ids('   ')).toEqual([ALL_TOPICS, 't1', 't2', 't3']);
  });

  it('keeps the order of the options when several match', () => {
    expect(ids('a')).toEqual([ALL_TOPICS, 't1', 't2']);
  });
});
