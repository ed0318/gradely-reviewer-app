import { describe, expect, it } from 'vitest';
import { formatTopicCount } from '../weakSpotsFilterText';
import { ALL_TOPICS, buildTopicOptions } from '../weakSpotsTopicFilter';
import { buildTopicComboOptions, matchTopicOptions } from '../weakSpotsTopicSearch';
import { buildContent } from './weakSpotsFixtures';
import { menuOf } from './weakSpotsReadFakes';

/**
 * QA edges for the TOPIC field's options and search (spec reviewer-weak-spots-topic-filter.md, "Dropdown search
 * v2", AC1 and AC12): accents typed or stored either way, Filipino ñ, emoji, punctuation, counts at the comma,
 * and the order the student sees.
 */

const NFD_SENORITA = 'Señorita vocab';
const OPTIONS = buildTopicComboOptions({
  allCount: 9,
  topics: [
    { topicId: 'nino', title: 'Mga Niño at Niña', attemptCount: 1 },
    { topicId: 'ano', title: 'BAGONG TAÓN, AÑO NUEVO', attemptCount: 1 },
    { topicId: 'cafe', title: 'Café Über Science', attemptCount: 1 },
    { topicId: 'nfd', title: NFD_SENORITA, attemptCount: 1 },
    { topicId: 'emoji', title: 'Family 👨‍👩‍👧 and 👍🏽 tips 📚', attemptCount: 1 },
    { topicId: 'regex', title: 'C++ (part 1) [a-z]*.?', attemptCount: 1 },
    { topicId: 'twin-a', title: 'Geometry', attemptCount: 2 },
    { topicId: 'twin-b', title: 'Geometry', attemptCount: 1 },
  ],
});
const ids = (query: string) => matchTopicOptions(OPTIONS, query).map((option) => option.id);

describe('search: accents and case, either way round (AC12)', () => {
  it('finds ñ from a plain n, an ñ, or a capital Ñ', () => {
    expect(ids('nino')).toEqual(['nino']);
    expect(ids('niña')).toEqual(['nino']);
    expect(ids('NIÑO')).toEqual(['nino']);
    expect(ids('ano nuevo')).toEqual(['ano']);
  });

  it('finds an accented title typed with an accent the title does not have, and the reverse', () => {
    expect(ids('taón')).toEqual(['ano']);
    expect(ids('taon')).toEqual(['ano']);
    expect(ids('cafe uber')).toEqual(['cafe']);
    expect(ids('CAFÉ ÜBER')).toEqual(['cafe']);
  });

  it('finds a title stored decomposed (pasted text) from a precomposed query, and a decomposed query finds a precomposed title', () => {
    expect(ids('señorita')).toEqual(['nfd']);
    expect(ids('senorita')).toEqual(['nfd']);
    expect(ids('Niño')).toEqual(['nino']);
  });
});

describe('search: emoji, punctuation and whitespace (AC12)', () => {
  it('matches an emoji alone, a joined family emoji and a skin-tone emoji as written', () => {
    expect(ids('📚')).toEqual(['emoji']);
    expect(ids('👨‍👩‍👧')).toEqual(['emoji']);
    expect(ids('👍🏽 tips')).toEqual(['emoji']);
  });

  it('treats regex characters as plain text', () => {
    expect(ids('c++')).toEqual(['regex']);
    expect(ids('(part 1)')).toEqual(['regex']);
    expect(ids('[a-z]*.?')).toEqual(['regex']);
    expect(ids('.*')).toEqual([]);
  });

  it('trims tabs and new lines as well as spaces, and a query longer than any title finds nothing', () => {
    expect(ids('\t geometry \n')).toEqual(['twin-a', 'twin-b']);
    expect(ids('\n\t ')).toEqual(OPTIONS.map((option) => option.id));
    expect(ids('Geometry and a great deal more')).toEqual([]);
  });

  it('lists two topics with the same title both, in their own order', () => {
    expect(ids('GEOMETRY')).toEqual(['twin-a', 'twin-b']);
  });

  it('returns a new list and never changes the options it was given', () => {
    const before = OPTIONS.map((option) => ({ ...option }));
    const all = matchTopicOptions(OPTIONS, '');
    all.pop();
    matchTopicOptions(OPTIONS, 'nino');
    expect(OPTIONS).toEqual(before);
    expect(all).not.toBe(OPTIONS);
  });

  it('returns nothing for any query over an empty list', () => {
    expect(matchTopicOptions([], 'x')).toEqual([]);
    expect(matchTopicOptions([], '')).toEqual([]);
  });
});

describe('the options, built from real attempts (AC1)', () => {
  const entry = (id: string, topicId: string | null, topicTitle: string | null, finishedAt: number) => buildContent({ id, topicId, topicTitle, finishedAt, items: [] });
  const optionsOf = (index: Array<ReturnType<typeof entry>>) => buildTopicOptions(menuOf(index));

  it('puts All topics first, then topics by newest finished attempt, leaving deleted topics out but in the All count', () => {
    const index = [
      entry('a1', 't-old', 'Old topic', 100),
      entry('a2', null, null, 900),
      entry('a3', 't-new', 'Newest topic', 800),
      entry('a4', 't-old', 'Old topic', 200),
      entry('a5', 't-gone', null, 950),
    ];
    const options = buildTopicComboOptions(optionsOf(index));
    expect(options.map((option) => [option.id, option.label, option.sample])).toEqual([
      [ALL_TOPICS, 'All topics', '5 attempts'],
      ['t-new', 'Newest topic', '1 attempt'],
      ['t-old', 'Old topic', '2 attempts'],
    ]);
  });

  it('keeps All topics first even when a topic is titled "All topics" or sorts before it', () => {
    const index = [entry('a1', 't-aaa', 'All topics', 500), entry('a2', 't-0', '0 Aardvark', 400)];
    const options = buildTopicComboOptions(optionsOf(index));
    expect(options.map((option) => option.id)).toEqual([ALL_TOPICS, 't-aaa', 't-0']);
    expect(matchTopicOptions(options, 'all topics').map((option) => option.id)).toEqual([ALL_TOPICS, 't-aaa']);
  });

  it('gives one topic two options, All topics and that topic, both with "1 attempt"', () => {
    const options = buildTopicComboOptions(optionsOf([entry('a1', 't-one', 'Only one', 10)]));
    expect(options.map((option) => [option.id, option.sample])).toEqual([
      [ALL_TOPICS, '1 attempt'],
      ['t-one', '1 attempt'],
    ]);
  });

  it('gives only All topics when every attempt is of a deleted topic', () => {
    const options = buildTopicComboOptions(optionsOf([entry('a1', null, null, 10), entry('a2', 't-gone', null, 20)]));
    expect(options).toEqual([{ id: ALL_TOPICS, label: 'All topics', sample: '2 attempts' }]);
  });
});

describe('the count hint at the comma (strings: weakSpots.topicField.count)', () => {
  it('writes 999 plain, a comma from 1,000, and one per thousand after', () => {
    expect(formatTopicCount(999)).toBe('999 attempts');
    expect(formatTopicCount(1000)).toBe('1,000 attempts');
    expect(formatTopicCount(1250)).toBe('1,250 attempts');
    expect(formatTopicCount(1_000_000)).toBe('1,000,000 attempts');
  });
});
