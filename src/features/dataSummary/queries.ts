import { openDatabase } from '@/db/client';
import { readDataSummary, type DataSummaryRead } from '@/db/repositories/dataSummaryReads';
import { summarizeLocalData, type LocalDataSummary } from '@/db/repositories/localData';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/** The Data summary screen: every count on it. Read when the screen opens and each time it comes back to the front. */
export const DATA_SUMMARY_KEY: QueryKey = [QUERY_ROOTS.settings, 'dataSummary'];
/** Settings' Data summary row: three counts only, so opening Settings never reads more than it shows. */
export const DATA_COUNTS_KEY: QueryKey = [QUERY_ROOTS.settings, 'dataCounts'];

export const readDataSummaryNow = async (): Promise<DataSummaryRead> => readDataSummary(await openDatabase());

export const readDataCountsNow = async (): Promise<LocalDataSummary> => summarizeLocalData(await openDatabase());
