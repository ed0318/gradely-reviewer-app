/**
 * The piano tracks that ship inside the app (D-B1). Each one is credited in Settings › Music › "About the built-in
 * tracks", so the credit fields are required: a track is not added without its title, performer, source and license
 * as legal-compliance verified them (T2, `docs/specs/reviewer-music-tracks.md`, "Replacement tracks (19 Dec)").
 * Open Goldberg Variations via Wikimedia Commons, CC0 1.0, checked 19 Dec 2026. Each track joins two variations in
 * album order with a short gap, as AAC 64 kbps stereo with the loudness evened out.
 * The title, performer, "Open Goldberg Variations via Wikimedia Commons" and "CC0 1.0" must stay in the credits.
 */
export type BuiltinTrack = {
  /** Stable forever: a turned-off track is remembered by this id. */
  id: string;
  title: string;
  performer: string;
  /** Where the recording comes from, for the credit line. */
  source: string;
  license: string;
  /** `require('../../../assets/music/<file>.m4a')`: Metro gives the bundled file a number. */
  asset: number;
  /** Length in ms, read from the bundled file with ffprobe. Shown on the track's row. */
  durationMs: number;
};

const PERFORMER = 'Kimiko Ishizaka, piano';
const SOURCE = 'Open Goldberg Variations via Wikimedia Commons';
const LICENSE = 'CC0 1.0 (public domain)';

export const BUILTIN_TRACKS: readonly BuiltinTrack[] = [
  {
    id: 'builtin-bach-goldberg-var-01-02',
    title: 'Bach, Goldberg Variations, BWV 988: Variations 1 and 2',
    performer: PERFORMER,
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/bach-goldberg-var-01-02.m4a'),
    durationMs: 240100,
  },
  {
    id: 'builtin-bach-goldberg-var-04-05',
    title: 'Bach, Goldberg Variations, BWV 988: Variations 4 and 5',
    performer: PERFORMER,
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/bach-goldberg-var-04-05.m4a'),
    durationMs: 163600,
  },
  {
    id: 'builtin-bach-goldberg-var-07-08',
    title: 'Bach, Goldberg Variations, BWV 988: Variations 7 and 8',
    performer: PERFORMER,
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/bach-goldberg-var-07-08.m4a'),
    durationMs: 249600,
  },
  {
    id: 'builtin-bach-goldberg-var-18-19',
    title: 'Bach, Goldberg Variations, BWV 988: Variations 18 and 19',
    performer: PERFORMER,
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/bach-goldberg-var-18-19.m4a'),
    durationMs: 195100,
  },
];
