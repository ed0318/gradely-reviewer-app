/**
 * The ids of the piano tracks that ship inside the app, in album order, kept apart from `builtinTracks.ts` so the
 * preferences can read them without loading the audio files. `builtinTracks.test.ts` holds this list to the catalog:
 * a built-in track is added to both.
 */
export const BUILTIN_TRACK_IDS: readonly string[] = [
  'builtin-bach-goldberg-var-01-02',
  'builtin-bach-goldberg-var-04-05',
  'builtin-bach-goldberg-var-07-08',
  'builtin-bach-goldberg-var-18-19',
];

/** The one built-in track that is on for a new phone (Variations 4 and 5). The others start off until the person turns them on. */
export const DEFAULT_BUILTIN_TRACK_ID = 'builtin-bach-goldberg-var-04-05';
