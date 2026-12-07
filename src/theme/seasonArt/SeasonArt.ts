/** The four pieces of art a season draws, each a complete SVG document. */
export type SeasonArt = {
  /** 390 x 88, across the top of a tab's header. */
  band: string;
  /** 180 x 140, in a full-size empty state. */
  spot: string;
  /** An 80 x 80 tile, repeated behind the page. */
  pattern: string;
  /** 64 x 64, on a card's corner. */
  corner: string;
};
