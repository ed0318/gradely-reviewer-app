import { useMemo } from 'react';
import { useLocalQuery } from '@/lib/query';
import { readImportedTemplateIds, subjectImportedKey } from '../templateActions';
import { findSubject, listTopicsOfSubject } from '../templateCatalog';
import type { SubjectSummary, TemplateSummary } from '../templateTypes';

export type SubjectTopicsState = {
  /** Null for a key the app does not have. */
  subject: SubjectSummary | null;
  topics: TemplateSummary[];
  /** Ids of the topics already on this phone. Empty until the read answers, and when it fails: the rows then show without the mark. */
  addedIds: ReadonlySet<string>;
};

/**
 * One subject and its topics. The topics are bundled JSON, read in the same frame; the "Added" marks come from one
 * local read for the whole subject, so the rows never wait for them and keep their height when the marks arrive.
 */
export function useSubjectTopics(subjectKey: string): SubjectTopicsState {
  const subject = useMemo(() => findSubject(subjectKey), [subjectKey]);
  const topics = useMemo(() => listTopicsOfSubject(subjectKey), [subjectKey]);
  const added = useLocalQuery({
    queryKey: subjectImportedKey(subjectKey),
    queryFn: () => readImportedTemplateIds(topics.map((topic) => topic.id)),
    enabled: topics.length > 0,
  });
  const addedIds = useMemo<ReadonlySet<string>>(() => new Set(added.data ?? []), [added.data]);
  return { subject, topics, addedIds };
}
