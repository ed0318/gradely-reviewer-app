import { describe, expect, it } from 'vitest';
import { MOST_MISSED_LIMIT, buildTopicTrends, buildWeakSpots, rankMissedTypes, rankMostMissedQuestions } from '../weakSpots';
import { buildContent, type AttemptSpec, type ItemSpec } from './weakSpotsFixtures';

const right = (text: string, type?: ItemSpec['type']): ItemSpec => ({ text, type, outcome: 'right' });
const wrong = (text: string, type?: ItemSpec['type']): ItemSpec => ({ text, type, outcome: 'wrong' });
const attempt = (spec: Partial<AttemptSpec> & Pick<AttemptSpec, 'id' | 'finishedAt'>) => buildContent({ items: [right('filler')], ...spec });

describe('buildTopicTrends', () => {
  it('keeps the last six percents oldest first, and the first percent of the whole window', () => {
    const scores = [10, 20, 30, 40, 50, 60, 70, 80];
    const trends = buildTopicTrends(scores.map((score, index) => attempt({ id: `a${index}`, finishedAt: 100 + index, score, totalPoints: 100 })));
    expect(trends).toEqual([{ topicId: 'topic-1', title: 'Algebra basics', percents: [30, 40, 50, 60, 70, 80], latestPercent: 80, firstPercent: 10, tryCount: 8 }]);
  });

  it('does not depend on the order the attempts arrive in', () => {
    const newestFirst = [
      attempt({ id: 'new', finishedAt: 300, score: 9 }),
      attempt({ id: 'mid', finishedAt: 200, score: 7 }),
      attempt({ id: 'old', finishedAt: 100, score: 5 }),
    ];
    expect(buildTopicTrends(newestFirst)[0]).toMatchObject({ percents: [50, 70, 90], firstPercent: 50, latestPercent: 90 });
  });

  it('puts the lowest latest percent first, then the title', () => {
    const trends = buildTopicTrends([
      attempt({ id: 'a', finishedAt: 1, topicId: 't-high', topicTitle: 'Zoology', score: 9 }),
      attempt({ id: 'b', finishedAt: 2, topicId: 't-low', topicTitle: 'Physics', score: 2 }),
      attempt({ id: 'c', finishedAt: 3, topicId: 't-tie-b', topicTitle: 'Chemistry', score: 5 }),
      attempt({ id: 'd', finishedAt: 4, topicId: 't-tie-a', topicTitle: 'Algebra', score: 5 }),
    ]);
    expect(trends.map((trend) => trend.title)).toEqual(['Physics', 'Algebra', 'Chemistry', 'Zoology']);
  });

  it('leaves out a deleted topic, and an attempt with no points to score', () => {
    const trends = buildTopicTrends([
      attempt({ id: 'gone', finishedAt: 1, topicId: null }),
      attempt({ id: 'zero', finishedAt: 2, topicId: 't-zero', topicTitle: 'Empty', score: 0, totalPoints: 0 }),
      attempt({ id: 'unscored', finishedAt: 3, topicId: 't-null', topicTitle: 'Unscored', score: null, totalPoints: null }),
      attempt({ id: 'ok', finishedAt: 4, score: 8 }),
    ]);
    expect(trends.map((trend) => trend.topicId)).toEqual(['topic-1']);
  });

  it('counts only the scored attempts of a topic that also has an unscored one', () => {
    const trends = buildTopicTrends([attempt({ id: 'zero', finishedAt: 1, score: 0, totalPoints: 0 }), attempt({ id: 'ok', finishedAt: 2, score: 8 })]);
    expect(trends[0]).toMatchObject({ tryCount: 1, percents: [80], firstPercent: 80 });
  });

  it('is empty with no attempts', () => {
    expect(buildTopicTrends([])).toEqual([]);
  });
});

describe('rankMissedTypes', () => {
  it('ranks by miss rate and counts a blank answer as missed', () => {
    const rows = rankMissedTypes([
      attempt({
        id: 'a',
        finishedAt: 1,
        items: [
          wrong('mc 1', 'multiple'),
          right('mc 2', 'multiple'),
          right('tf 1', 'truefalse'),
          { text: 'tf 2', type: 'truefalse', outcome: 'blank' },
          wrong('id 1'),
          wrong('id 2'),
          wrong('id 3'),
          right('id 4'),
        ],
      }),
    ]);
    expect(rows).toEqual([
      { type: 'identification', missed: 3, judged: 4, missPercent: 75 },
      { type: 'multiple', missed: 1, judged: 2, missPercent: 50 },
      { type: 'truefalse', missed: 1, judged: 2, missPercent: 50 },
    ]);
  });

  it('does not count a pending essay, and leaves essays out until one is judged', () => {
    const pendingOnly = rankMissedTypes([attempt({ id: 'a', finishedAt: 1, items: [{ text: 'essay', type: 'essay', outcome: 'pending' }, right('id')] })]);
    expect(pendingOnly.map((row) => row.type)).toEqual(['identification']);
    const marked = rankMissedTypes([attempt({ id: 'a', finishedAt: 1, items: [wrong('essay', 'essay'), { text: 'essay 2', type: 'essay', outcome: 'pending' }] })]);
    expect(marked).toEqual([{ type: 'essay', missed: 1, judged: 1, missPercent: 100 }]);
  });

  it('shows a type with nothing missed at 0 percent, after the types that were missed', () => {
    const rows = rankMissedTypes([attempt({ id: 'a', finishedAt: 1, items: [right('mc', 'multiple'), wrong('id')] })]);
    expect(rows.map((row) => [row.type, row.missPercent])).toEqual([['identification', 100], ['multiple', 0]]);
  });

  it('compares rates exactly, not by rounded percents', () => {
    const rows = rankMissedTypes([
      attempt({ id: 'a', finishedAt: 1, items: [wrong('a', 'multiple'), right('b', 'multiple'), right('c', 'multiple'), wrong('d', 'truefalse'), right('e', 'truefalse'), right('f', 'truefalse'), right('g', 'truefalse')] }),
    ]);
    expect(rows.map((row) => row.type)).toEqual(['multiple', 'truefalse']);
  });

  it('breaks an equal rate by the usual order of types', () => {
    const rows = rankMissedTypes([attempt({ id: 'a', finishedAt: 1, items: [wrong('t', 'truefalse'), wrong('m', 'multiple')] })]);
    expect(rows.map((row) => row.type)).toEqual(['multiple', 'truefalse']);
  });
});

describe('rankMostMissedQuestions', () => {
  it('treats spacing and capitals as the same question, and shows the newest wording', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 1, items: [wrong('What is the slope of  y = 3x + 2?')] }),
      attempt({ id: 'b', finishedAt: 2, items: [wrong('  what IS the slope of y = 3x + 2? ')] }),
    ]);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]).toMatchObject({ questionText: '  what IS the slope of y = 3x + 2? ', missedCount: 2, seenCount: 2 });
  });

  it('does not merge the same text across topics or types', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 1, topicId: 't1', items: [wrong('Same words')] }),
      attempt({ id: 'b', finishedAt: 2, topicId: 't2', topicTitle: 'Other', items: [wrong('Same words')] }),
      attempt({ id: 'c', finishedAt: 3, topicId: 't1', items: [wrong('Same words', 'truefalse')] }),
    ]);
    expect(ranked).toHaveLength(3);
  });

  it('merges across exams of the same topic', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 1, examId: 'e1', examName: 'Quiz 1', items: [wrong('Q')] }),
      attempt({ id: 'b', finishedAt: 2, examId: 'e2', examName: 'Quiz 2', items: [wrong('Q')] }),
    ]);
    expect(ranked[0]).toMatchObject({ missedCount: 2, examName: 'Quiz 2' });
  });

  it('keeps a deleted topic\'s questions apart by exam, with no topic title', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 1, examId: 'e1', topicId: null, items: [wrong('Q')] }),
      attempt({ id: 'b', finishedAt: 2, examId: 'e2', topicId: null, items: [wrong('Q')] }),
      attempt({ id: 'c', finishedAt: 3, examId: 'e2', topicId: null, items: [wrong('Q')] }),
    ]);
    expect(ranked.map((row) => [row.missedCount, row.topicTitle])).toEqual([[2, null], [1, null]]);
  });

  it('sorts by misses, then miss rate, then the most recent miss', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 10, items: [wrong('twice, seen twice'), wrong('twice, seen thrice'), wrong('once, old'), right('once, new')] }),
      attempt({ id: 'b', finishedAt: 20, items: [wrong('twice, seen twice'), wrong('twice, seen thrice'), right('once, old'), wrong('once, new')] }),
      attempt({ id: 'c', finishedAt: 30, items: [right('twice, seen thrice')] }),
    ]);
    // "once" ones: old missed once of two, new missed once of two, but new was missed later.
    expect(ranked.map((row) => row.questionText)).toEqual(['twice, seen twice', 'twice, seen thrice', 'once, new', 'once, old']);
  });

  it('breaks a full tie by the more recent miss', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 10, items: [wrong('older miss'), right('newer miss')] }),
      attempt({ id: 'b', finishedAt: 20, items: [right('older miss'), wrong('newer miss')] }),
    ]);
    expect(ranked.map((row) => row.questionText)).toEqual(['newer miss', 'older miss']);
  });

  it('does not count a pending essay as seen, or as missed', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'a', finishedAt: 1, items: [wrong('Explain', 'essay')] }),
      attempt({ id: 'b', finishedAt: 2, items: [{ text: 'Explain', type: 'essay', outcome: 'pending' }] }),
    ]);
    expect(ranked[0]).toMatchObject({ missedCount: 1, seenCount: 1 });
  });

  it('names the newest attempt the question was missed in, with how many items it missed', () => {
    const ranked = rankMostMissedQuestions([
      attempt({ id: 'old', finishedAt: 1, items: [wrong('Q'), wrong('x1'), wrong('x2')] }),
      attempt({ id: 'newest-miss', finishedAt: 2, examName: 'Quiz 2', items: [wrong('Q'), wrong('y1'), right('y2'), { text: 'e', type: 'essay', outcome: 'pending' }] }),
      attempt({ id: 'newest-right', finishedAt: 3, items: [right('Q'), wrong('z1'), wrong('z2'), wrong('z3')] }),
    ]);
    const row = ranked.find((candidate) => candidate.questionText === 'Q');
    expect(row).toMatchObject({ examName: 'Quiz 2', lastMissedAt: 2, missedCount: 2, seenCount: 3 });
    // Two items missed in that attempt: Q and y1. The pending essay is not missed.
    expect(row?.source).toEqual({ attemptId: 'newest-miss', missedItemCount: 2 });
  });

  it('stops at the limit, and lists nothing when nothing was missed', () => {
    const many = attempt({ id: 'a', finishedAt: 1, items: Array.from({ length: 14 }, (_, index) => wrong(`Q${index}`)) });
    expect(rankMostMissedQuestions([many], MOST_MISSED_LIMIT)).toHaveLength(10);
    expect(rankMostMissedQuestions([many], 3)).toHaveLength(3);
    expect(rankMostMissedQuestions([attempt({ id: 'b', finishedAt: 1 })])).toEqual([]);
  });
});

describe('buildWeakSpots', () => {
  it('counts the window and the missed items', () => {
    const result = buildWeakSpots([attempt({ id: 'a', finishedAt: 1, items: [wrong('Q'), right('R')] }), attempt({ id: 'b', finishedAt: 2, items: [right('Q')] })]);
    expect(result).toMatchObject({ attemptCount: 2, missedItemCount: 1 });
    expect(result.topics).toHaveLength(1);
    expect(result.types).toHaveLength(1);
    expect(result.mostMissed).toHaveLength(1);
  });

  it('reports nothing missed when every item was right or pending', () => {
    const result = buildWeakSpots([attempt({ id: 'a', finishedAt: 1, items: [right('Q'), { text: 'e', type: 'essay', outcome: 'pending' }] })]);
    expect(result).toMatchObject({ attemptCount: 1, missedItemCount: 0, mostMissed: [] });
  });

  it('counts judged items without a pending essay: wrong, right and pending make 1 of 2', () => {
    const result = buildWeakSpots([attempt({ id: 'a', finishedAt: 1, items: [wrong('Q'), right('R'), { text: 'e', type: 'essay', outcome: 'pending' }] })]);
    expect(result).toMatchObject({ missedItemCount: 1, judgedItemCount: 2, missPercent: 50 });
  });

  it('works the total miss percent once, with the same rounding as the type rows', () => {
    const items = [wrong('A'), ...Array.from({ length: 2 }, (_, index) => right(`R${index}`))];
    const result = buildWeakSpots([attempt({ id: 'a', finishedAt: 1, items })]);
    expect(result.missPercent).toBe(33);
    expect(result.types[0].missPercent).toBe(result.missPercent);
  });

  it('is empty with no attempts', () => {
    expect(buildWeakSpots([])).toEqual({ attemptCount: 0, missedItemCount: 0, judgedItemCount: 0, missPercent: 0, topics: [], types: [], mostMissed: [], recentScores: { bars: [], averagePercent: null, changePercent: null } });
  });
});
