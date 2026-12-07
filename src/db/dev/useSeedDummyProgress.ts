import { useEffect, useRef } from 'react';
import { File, Paths } from 'expo-file-system';
import { isApiMocked } from '@/api/config';
import { openDatabase, queueWrite } from '@/db/client';
import { announceExamsChanged, useExamsChangeVersion } from '@/features/exams/examsChangeSignal';
import { useTopicsChangeVersion } from '@/features/topics/topicsChangeSignal';
import { useAccount } from '@/state/AccountProvider';
import { getTopic } from '../repositories/topics';
import { buildDummyProgressExams } from './dummyProgressData';
import { buildDummyTopics } from './dummyTopicData';
import { seedDummyExam } from './seedDummyExams';

/**
 * DEV ONLY: more finished exams for the Progress tab (two ordinary ones, one
 * with 200 attempts, and about 30 more on the catalog topics plus two scheduled
 * ones for Up next), written after `useSeedDummyExams` has run.
 *
 * ON under the same conditions as the other dummy seeds (development build, the
 * dummy API on, `EXPO_PUBLIC_DEV_SEED` not `0`, the dummy account Ana). It waits
 * for the exams seed's marker file, runs once, and records that with its own
 * marker `dev-seed-progress-v2` in the documents folder. Delete the app, or that
 * file, to run it again (an exam that is already whole is left as it is). It never calls the server.
 *
 * To remove the feature: delete `src/db/dev/useSeedDummyProgress.ts` and
 * `dummyProgressData.ts` and the one call in app/(tabs)/_layout.tsx, or delete `src/db/dev` whole.
 */
const IS_SEED_ENABLED = __DEV__ && isApiMocked && process.env.EXPO_PUBLIC_DEV_SEED !== '0';
const DUMMY_ACCOUNT_EMAIL = 'ana@example.com';
const EXAMS_MARKER_FILE_NAME = 'dev-seed-exams-v2';
const MARKER_FILE_NAME = 'dev-seed-progress-v2';

export function useSeedDummyProgress(): void {
  const { session } = useAccount();
  const signedInEmail = session.kind === 'signed_in' ? session.account.email : null;
  // The exams seed ticks this when it is done; a phone that already has them starts at once.
  const examsVersion = useExamsChangeVersion();
  // The catalog topics arrive one write at a time, so the check runs again as they do.
  const topicsVersion = useTopicsChangeVersion();
  const isStartedRef = useRef(false);

  useEffect(() => {
    if (!IS_SEED_ENABLED || signedInEmail !== DUMMY_ACCOUNT_EMAIL || isStartedRef.current) return;
    const marker = new File(Paths.document, MARKER_FILE_NAME);
    if (marker.exists || !new File(Paths.document, EXAMS_MARKER_FILE_NAME).exists) return;

    let isActive = true;
    const timer = setTimeout(() => {
      void (async () => {
        const database = await openDatabase();
        const exams = buildDummyProgressExams(buildDummyTopics(), Date.now());
        // The exams copy their topics' questions, so they wait for every one of those topics.
        for (const topicId of new Set(exams.map((built) => built.exam.topicId))) if (topicId && !(await getTopic(database, topicId))) return;
        if (!isActive || isStartedRef.current) return;
        isStartedRef.current = true;
        for (const built of exams) await queueWrite((writer) => seedDummyExam(writer, built));
        marker.write('seeded');
        announceExamsChanged();
      })().catch((error: unknown) => {
        isStartedRef.current = false;
        console.warn('[reviewer] dummy progress not seeded', error);
      });
    }, 1500);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [signedInEmail, examsVersion, topicsVersion]);
}
