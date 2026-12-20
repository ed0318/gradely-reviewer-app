import { useCallback, useMemo, useState } from 'react';
import { findSubjectTemplates } from '../templateCatalog';
import type { TemplateLevel } from '../templateTypes';
import { buildTemplateBrowseRows, type TemplateBrowseRow } from '../templateBrowseRows';

export type TemplateBrowse = {
  status: 'unknown' | 'ready';
  subjectName: string;
  /** The level the subject belongs to, for the header's eyebrow. Null when the subject is unknown. */
  level: TemplateLevel | null;
  rows: TemplateBrowseRow[];
  toggleExpanded: (templateId: string) => void;
};

/** One subject's sets for reading: all collapsed to start, opened one by one. Bundled content, read synchronously. Nothing is saved. */
export function useTemplateBrowse(subjectKey: string): TemplateBrowse {
  const found = useMemo(() => findSubjectTemplates(subjectKey), [subjectKey]);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set());
  const rows = useMemo(() => buildTemplateBrowseRows(found?.templates ?? [], expandedIds), [found, expandedIds]);
  const toggleExpanded = useCallback((templateId: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(templateId)) next.add(templateId);
      return next;
    });
  }, []);
  return { status: found ? 'ready' : 'unknown', subjectName: found?.subject ?? '', level: found?.templates[0].level ?? null, rows, toggleExpanded };
}
