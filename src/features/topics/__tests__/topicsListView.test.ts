import { describe, expect, it } from 'vitest';
import type { TopicListItem } from '@/db/records';
import { arrangeTopics, describeTopicCount } from '../topicsListView';

const topic = (id: string, title: string, updatedAt: number): TopicListItem => ({ id, title, subjectLabel: null, updatedAt, questionCount: 5 });
const TOPICS = [topic('a', 'Civil Service — Numerical', 300), topic('b', 'LET Gen Ed — English', 100), topic('c', 'Pharmacology', 200)];
const ids = (list: TopicListItem[]) => list.map((item) => item.id);

describe('arrangeTopics', () => {
  it('puts the most recently edited first for newest, last for oldest', () => {
    expect(ids(arrangeTopics(TOPICS, '', 'newest'))).toEqual(['a', 'c', 'b']);
    expect(ids(arrangeTopics(TOPICS, '', 'oldest'))).toEqual(['b', 'c', 'a']);
  });

  it('keeps topics whose name holds the search, in any case, then orders them', () => {
    expect(ids(arrangeTopics(TOPICS, ' ENGLISH ', 'newest'))).toEqual(['b']);
    expect(ids(arrangeTopics(TOPICS, 'e', 'oldest'))).toEqual(['b', 'a']);
    expect(arrangeTopics(TOPICS, 'chemistry', 'newest')).toEqual([]);
  });

  it('finds an accented name however the accent was typed', () => {
    const list = [topic('a', 'Café Français', 1)];
    expect(ids(arrangeTopics(list, 'café', 'newest'))).toEqual(['a']);
  });

  it('settles a tie on the id and leaves its input alone', () => {
    const tied = [topic('b', 'B', 5), topic('a', 'A', 5)];
    expect(ids(arrangeTopics(tied, '', 'newest'))).toEqual(['a', 'b']);
    expect(ids(tied)).toEqual(['b', 'a']);
  });
});

describe('describeTopicCount', () => {
  it('counts all, and "x of y" while a search narrows the list', () => {
    expect(describeTopicCount(200, 200)).toBe('200 topics');
    expect(describeTopicCount(1, 1)).toBe('1 topic');
    expect(describeTopicCount(3, 200)).toBe('3 of 200 topics');
  });
});
