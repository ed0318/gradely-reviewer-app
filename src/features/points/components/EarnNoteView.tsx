import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { InfoNote } from '@/components/InfoNote';
import type { EarnNote } from '../earnView';

/**
 * One message at a time, in the phase's tone. A screen reader hears it when it
 * appears: Android through the live region, iOS through an announcement.
 */
export function EarnNoteView({ note }: { note: EarnNote | null }) {
  const text = note?.text ?? null;
  useEffect(() => {
    if (text && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  if (!note) return null;
  if (note.tone === 'saved') return <FormMessage text={note.text} tone="saved" />;
  return <InfoNote text={note.text} icon={note.icon} tone={note.tone} />;
}
