import { createContext, type RefObject } from 'react';
import type { ScrollView } from 'react-native';

/**
 * The scroll view a screen's tour targets sit in. A `TourTarget` below it scrolls itself into view
 * when Show me finds it out of the window. Screens whose targets are always in view need not provide it.
 */
export const TourScrollContext = createContext<RefObject<ScrollView | null> | null>(null);
