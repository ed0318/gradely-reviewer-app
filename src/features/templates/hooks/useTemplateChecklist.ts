import { useCallback, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useLocalQuery } from '@/lib/query';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { importTemplate, readImportedTemplate, templateImportedKey } from '../templateActions';
import { findTemplate } from '../templateCatalog';
import type { Template, TemplateItem } from '../templateTypes';

export type ChecklistState = {
  template: Template | null;
  items: readonly TemplateItem[];
  /** Ids of the items already in the person's topic (shown ticked and fixed). */
  alreadyInIds: ReadonlySet<string>;
  /** Ids ticked to import now (never one that is already in). */
  tickedIds: ReadonlySet<string>;
  tickedCount: number;
  isAllTicked: boolean;
  isReady: boolean;
  isImporting: boolean;
  errorMessage: string | null;
  toggle: (itemId: string) => void;
  toggleAll: () => void;
  importTicked: () => void;
};

/**
 * The template checklist: every question starts ticked. What the topic already holds shows ticked and fixed, and
 * is never imported twice (D-C8). Only the ticked new ones are imported, into one topic: the first import makes
 * it and a later one tops it up.
 */
export function useTemplateChecklist(templateId: string): ChecklistState {
  const template = useMemo(() => findTemplate(templateId), [templateId]);
  const imported = useLocalQuery({ queryKey: templateImportedKey(templateId), queryFn: () => readImportedTemplate(templateId) });
  const isReady = imported.data !== undefined;
  const alreadyInIds = useMemo<ReadonlySet<string>>(() => new Set(imported.data?.templateItemIds ?? []), [imported.data]);
  const items = useMemo(() => template?.items ?? [], [template]);
  // What the person has unticked: everything else new is ticked, so the first draw needs no setup.
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(() => new Set());
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isImportingRef = useRef(false);
  const isMountedRef = useIsMountedRef();

  const tickedIds = useMemo<ReadonlySet<string>>(() => new Set(items.filter((item) => !alreadyInIds.has(item.id) && !unticked.has(item.id)).map((item) => item.id)), [items, alreadyInIds, unticked]);
  const newCount = items.length - alreadyInIds.size;
  const isAllTicked = newCount > 0 && tickedIds.size === newCount;

  const toggle = useCallback((itemId: string) => {
    setUnticked((current) => {
      const next = new Set(current);
      if (!next.delete(itemId)) next.add(itemId);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setUnticked(isAllTicked ? new Set(items.filter((item) => !alreadyInIds.has(item.id)).map((item) => item.id)) : new Set());
  }, [isAllTicked, items, alreadyInIds]);

  const importTicked = useCallback(() => {
    // One import however many taps: the button's busy state is not instant enough on its own.
    if (isImportingRef.current || tickedIds.size === 0) return;
    isImportingRef.current = true;
    setIsImporting(true);
    setErrorMessage(null);
    importTemplate(templateId, tickedIds)
      .then((result) => router.replace({ pathname: '/topic/[id]', params: { id: result.topicId } }))
      .catch((error: unknown) => {
        console.warn('[reviewer] template not imported', error);
        if (isMountedRef.current) setErrorMessage("Couldn't add the questions on this phone. Try again.");
      })
      .finally(() => {
        isImportingRef.current = false;
        if (isMountedRef.current) setIsImporting(false);
      });
  }, [isMountedRef, templateId, tickedIds]);

  return { template, items, alreadyInIds, tickedIds, tickedCount: tickedIds.size, isAllTicked, isReady, isImporting, errorMessage, toggle, toggleAll, importTicked };
}
