import { useCallback, useMemo, useState } from 'react';
import { findSubjectTemplates } from '../templateCatalog';
import { parseGradeParam } from '../gradeRouteParam';
import { findTemplateLevel } from '../templateIds';
import type { SchoolGrade, TemplateLevel } from '../templateTypes';
import { buildTemplateBrowseRows, type TemplateBrowseRow } from '../templateBrowseRows';

export type TemplateBrowse = {
  /** `no_grade_sets`: the subject is known but has no set in the grade of the link (an old link). */
  status: 'unknown' | 'ready' | 'no_grade_sets';
  subjectName: string;
  /** The level the subject belongs to, for the header's eyebrow. Null when the subject is unknown. */
  level: TemplateLevel | null;
  /** The grade applied from the route, or null for all grades (none, or one the app does not know). */
  grade: SchoolGrade | null;
  rows: TemplateBrowseRow[];
  toggleExpanded: (templateId: string) => void;
};

/**
 * One subject's sets for reading: all collapsed to start, opened one by one. Bundled content, read synchronously. Nothing is saved.
 * `gradeParam` is the screen's `grade` route param; with a valid grade only the sets that cover it are listed.
 */
export function useTemplateBrowse(subjectKey: string, gradeParam?: string | string[]): TemplateBrowse {
  const grade = parseGradeParam(gradeParam);
  const found = useMemo(() => findSubjectTemplates(subjectKey, grade), [subjectKey, grade]);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set());
  const rows = useMemo(() => buildTemplateBrowseRows(found?.templates ?? [], expandedIds), [found, expandedIds]);
  const toggleExpanded = useCallback((templateId: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(templateId)) next.add(templateId);
      return next;
    });
  }, []);
  const status = found === null ? 'unknown' : found.templates.length === 0 ? 'no_grade_sets' : 'ready';
  return { status, subjectName: found?.subject ?? '', level: found ? findTemplateLevel(subjectKey) : null, grade, rows, toggleExpanded };
}
