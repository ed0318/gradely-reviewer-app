import { ACTIVE_THEME, type ThemeName } from '../seasons';
import type { SeasonArt } from './SeasonArt';
import { BACKTOSCHOOL_ART } from './backtoschool';
import { CHRISTMAS_ART } from './christmas';
import { HALLOWEEN_ART } from './halloween';
import { HEARTS_ART } from './hearts';
import { MOVINGUP_ART } from './movingup';
import { NEWYEAR_ART } from './newyear';
import { TEACHERS_ART } from './teachers';
import { WIKA_ART } from './wika';

export type { SeasonArt };

/** Every season's art; classic has none. */
export const ART_BY_THEME: Record<ThemeName, SeasonArt | null> = {
  classic: null,
  newyear: NEWYEAR_ART,
  hearts: HEARTS_ART,
  movingup: MOVINGUP_ART,
  backtoschool: BACKTOSCHOOL_ART,
  wika: WIKA_ART,
  teachers: TEACHERS_ART,
  halloween: HALLOWEEN_ART,
  christmas: CHRISTMAS_ART,
};

/** The art for this build's theme, or null when it is the classic book. */
export const SEASON_ART: SeasonArt | null = ART_BY_THEME[ACTIVE_THEME];
