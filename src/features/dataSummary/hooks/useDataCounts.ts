import type { LocalDataSummary } from '@/db/repositories/localData';
import { useLocalQuery } from '@/lib/query';
import { DATA_COUNTS_KEY, readDataCountsNow } from '../queries';

/** Topics, questions and exams on this phone, for Settings' row. Null until read; a failed read leaves the row without a value. */
export function useDataCounts(): LocalDataSummary | null {
  const { data } = useLocalQuery({ queryKey: DATA_COUNTS_KEY, queryFn: readDataCountsNow, rereadOnFocus: 'always' });
  return data ?? null;
}
