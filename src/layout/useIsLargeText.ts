import { useWindowDimensions } from 'react-native';
import { LARGE_TEXT } from './useLayout';

/**
 * Whether the system text size is past `LARGE_TEXT` (about 135%), where a layout
 * reflows instead of squeezing: a row gives its name every line, a pair of cards
 * stacks. At or below it nothing changes, so the app matches gradely-app at
 * normal size.
 */
export function useIsLargeText(): boolean {
  return useWindowDimensions().fontScale > LARGE_TEXT;
}
