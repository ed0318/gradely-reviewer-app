import React from 'react';
import { Divider } from '@/components/Divider';
import { TOPICS_PAGE_SIZE, describePaging } from '@/lib/paging';
import type { TopicTrend } from '../weakSpots';
import { PagerRow } from '@/components/PagerRow';
import { TopicTrendRow } from './TopicTrendRow';

type Props = {
  topics: readonly TopicTrend[];
  pageIndex: number;
  onPageChange: (pageIndex: number) => void;
};

/** The body of the Topics fold: three topics to a page, the weakest first (at most one row for each topic in the window). */
export function TopicTrendsSection({ topics, pageIndex, onPageChange }: Props) {
  const paging = describePaging(topics.length, pageIndex, TOPICS_PAGE_SIZE);
  return (
    <>
      {topics.slice(paging.offset, paging.offset + TOPICS_PAGE_SIZE).map((trend, index) => (
        <React.Fragment key={trend.topicId}>
          {index > 0 && <Divider />}
          <TopicTrendRow trend={trend} />
        </React.Fragment>
      ))}
      <PagerRow paging={paging} onPageChange={onPageChange} />
    </>
  );
}
