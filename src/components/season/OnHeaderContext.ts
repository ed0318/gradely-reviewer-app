import { createContext } from 'react';

/**
 * True inside a tab's header. On a dark seasonal header a navy pill would vanish,
 * so `PrimaryPill` reads this and draws white there instead; no tab screen has to
 * know.
 */
export const OnHeaderContext = createContext(false);
