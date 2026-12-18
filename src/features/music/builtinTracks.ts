/**
 * The piano tracks that ship inside the app (D-B1). Each one is credited in Settings › Music › "About the built-in
 * tracks", so the credit fields are required: a track is not added without its title, performer, source and license
 * as legal-compliance verified them (T-B1, `docs/specs/reviewer-music-tracks.md`, checked 18 Dec 2026). All three are
 * Musopen recordings on Wikimedia Commons under CC0 1.0, made into AAC 64 kbps stereo with the loudness evened out.
 * The title, performer, "Musopen via Wikimedia Commons" and "CC0 1.0" must stay in the credits.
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
};

const SOURCE = 'Musopen via Wikimedia Commons';
const LICENSE = 'CC0 1.0 (public domain)';

export const BUILTIN_TRACKS: readonly BuiltinTrack[] = [
  {
    id: 'builtin-chopin-nocturne-op-posth-72-no-1',
    title: 'Chopin, Nocturne in E minor, Op. 72 no. 1',
    performer: 'Luke Faulkner, piano',
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/chopin-nocturne-op-posth-72-no-1.m4a'),
  },
  {
    id: 'builtin-beethoven-pathetique-adagio-cantabile',
    title: 'Beethoven, Piano Sonata No. 8 “Pathétique”, II. Adagio cantabile',
    performer: 'Paul Pitman, piano',
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/beethoven-pathetique-adagio-cantabile.m4a'),
  },
  {
    id: 'builtin-chopin-nocturne-op-15-no-2',
    title: 'Chopin, Nocturne in F-sharp major, Op. 15 no. 2',
    performer: 'Vadim Chaimovich, piano',
    source: SOURCE,
    license: LICENSE,
    asset: require('../../../assets/music/chopin-nocturne-op-15-no-2.m4a'),
  },
];
