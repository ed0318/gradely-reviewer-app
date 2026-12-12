import type { SegmentOption } from '@/components/Segmented';
import { LARGE_TEXT } from '@/layout/useLayout';
import type { ExamStatusFilter } from './examListView';

/** The four status segments of the Exams tab. The full names are always what a screen reader says. */

const SEGMENT_KEYS: readonly ExamStatusFilter[] = ['all', 'notStarted', 'inProgress', 'finished'];
const FULL_LABELS: Record<ExamStatusFilter, string> = { all: 'All', notStarted: 'Not started', inProgress: 'In progress', finished: 'Finished' };
const SHORT_LABELS: Record<ExamStatusFilter, string> = { all: 'All', notStarted: 'To start', inProgress: 'Started', finished: 'Finished' };

/** The widest full label ("Not started", "In progress") needs about this many dp at normal text (the spec's estimate, to be confirmed on a 360 dp phone). */
const FULL_LABEL_WIDTH_DP = 80;
/** Segmented caps label growth on Android at this scale (up to the large-text threshold). */
const ANDROID_TEXT_CAP = LARGE_TEXT;
/** Segmented's track padding, both sides. */
const TRACK_PADDING_DP = 6;

type FitInput = { platform: 'ios' | 'android' | 'windows' | 'macos' | 'web'; windowWidth: number; fontScale: number; gutter: number };

/**
 * Whether the short names (All, To start, Started, Finished) stand in for all four at once. Never only one:
 * mixed lengths read as a mistake. iOS shrinks a label to fit, so it always keeps the full names; Android caps
 * the growth and clips with an ellipsis, so it switches when the widest full label would not fit its segment.
 * Past large text (`LARGE_TEXT`) the segments wrap into a 2 x 2 grid that has the room, on both: always the full names.
 */
export function shouldUseShortStatusLabels({ platform, windowWidth, fontScale, gutter }: FitInput): boolean {
  if (platform === 'ios' || fontScale > LARGE_TEXT) return false;
  const segmentWidth = (windowWidth - gutter * 2 - TRACK_PADDING_DP) / SEGMENT_KEYS.length;
  return FULL_LABEL_WIDTH_DP * Math.min(fontScale, ANDROID_TEXT_CAP) > segmentWidth;
}

export function buildStatusSegmentOptions(useShortLabels: boolean): SegmentOption[] {
  const labels = useShortLabels ? SHORT_LABELS : FULL_LABELS;
  return SEGMENT_KEYS.map((key) => ({ key, label: labels[key], accessibilityLabel: FULL_LABELS[key] }));
}
