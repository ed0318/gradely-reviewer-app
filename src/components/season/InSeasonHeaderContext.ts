import { createContext } from 'react';

/**
 * True inside a `SeasonHeaderBlock`. A `BackBar` there is only the row: the block
 * around it already draws the header colour and the band.
 */
export const InSeasonHeaderContext = createContext(false);
