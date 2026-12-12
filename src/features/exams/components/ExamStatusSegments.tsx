import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { Segmented } from '@/components/Segmented';
import { space } from '@/theme/theme';
import type { ExamStatusFilter } from '../examListView';
import { buildStatusSegmentOptions, shouldUseShortStatusLabels } from '../examStatusSegments';

type Props = { value: ExamStatusFilter; onChange: (status: ExamStatusFilter) => void };

/**
 * All, Not started, In progress, Finished. When the long names would not fit on a narrow Android at normal text, all
 * four switch to the short set together. At large text the four wrap into a 2 x 2 grid with the full names. A screen
 * reader always hears the full name.
 */
export function ExamStatusSegments({ value, onChange }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const useShortLabels = shouldUseShortStatusLabels({ platform: Platform.OS, windowWidth: width, fontScale, gutter: space.gutter });
  return <Segmented options={buildStatusSegmentOptions(useShortLabels)} value={value} onChange={(key) => onChange(key as ExamStatusFilter)} wrapAtLargeText />;
}
