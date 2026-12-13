import type { IconName } from '@/components/Icon';
import type { NoticeKind } from '@/db/records';
import { color } from '@/theme/theme';

/** The tile each kind of notification wears in the list (gradely-app's tile, Reviewer's kinds). */
export const NOTICE_TILES: Record<NoticeKind, { icon: IconName; fg: string; bg: string }> = {
  study: { icon: 'bell', fg: color.primary, bg: color.primaryTint },
  exam: { icon: 'exam', fg: color.clay, bg: color.clayTint },
  low_points: { icon: 'points', fg: color.rust, bg: color.paper },
  points_received: { icon: 'points', fg: color.ok, bg: color.paper },
  points_taken_back: { icon: 'points', fg: color.rust, bg: color.paper },
};
