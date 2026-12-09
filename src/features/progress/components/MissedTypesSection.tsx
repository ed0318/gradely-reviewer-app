import React from 'react';
import { Divider } from '@/components/Divider';
import { TYPES_PAGE_SIZE, describePaging } from '@/lib/paging';
import type { MissedTypeRow as MissedTypeRowData } from '../weakSpots';
import { MissedTypeRow } from './MissedTypeRow';
import { PagerRow } from '@/components/PagerRow';

type Props = {
  types: readonly MissedTypeRowData[];
  pageIndex: number;
  onPageChange: (pageIndex: number) => void;
};

/** The body of the Question types fold: how often each kind of question was missed, the worst first. There are four kinds, so the pager is never drawn. */
export function MissedTypesSection({ types, pageIndex, onPageChange }: Props) {
  const paging = describePaging(types.length, pageIndex, TYPES_PAGE_SIZE);
  return (
    <>
      {types.slice(paging.offset, paging.offset + TYPES_PAGE_SIZE).map((row, index) => (
        <React.Fragment key={row.type}>
          {index > 0 && <Divider />}
          <MissedTypeRow row={row} />
        </React.Fragment>
      ))}
      <PagerRow paging={paging} onPageChange={onPageChange} />
    </>
  );
}
