import type { DataSummaryRead } from '@/db/repositories/dataSummaryReads';
import { useLocalQuery } from '@/lib/query';
import { DATA_SUMMARY_KEY, readDataSummaryNow } from '../queries';

export type DataSummaryState = {
  summary: DataSummaryRead | null;
  isLoading: boolean;
  /** The read failed and nothing is held: the screen offers Try again. */
  hasFailed: boolean;
  retry: () => void;
};

/** The Data summary screen's read, as the query `['settings', 'dataSummary']`. It never needs the network. */
export function useDataSummary(): DataSummaryState {
  const { data, isLoading, error, lastFailure, refetch } = useLocalQuery({ queryKey: DATA_SUMMARY_KEY, queryFn: readDataSummaryNow, rereadOnFocus: 'always' });
  return { summary: data ?? null, isLoading, hasFailed: data === undefined && (error !== null || lastFailure !== null), retry: refetch };
}
