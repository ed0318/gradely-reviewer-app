import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { font } from '@/theme/theme';

/**
 * Loaded at run time from the bundled files, so no app.json or package.json change. The keys are the PostScript names
 * inside the files: iOS names a loaded face by its PostScript name whatever the key, Android by the key, so only this
 * spelling resolves on both.
 */
const FAMILIES = { italic: 'DMSerifDisplay-Italic' } as const;

/**
 * DM Serif Display Italic for the quote. `isReady` is true once the face loaded or failed, and the card draws nothing
 * before that: a `Text` drawn before the face is registered keeps the system font on iOS even after the face arrives,
 * because its props never change. On failure the face is Zilla Slab (`font.title`), so the card is never held back.
 */
export function useInspirationFonts() {
  const [areLoaded, fontError] = useFonts({
    [FAMILIES.italic]: require('../../../../assets/fonts/DMSerifDisplay-Italic.ttf'),
  });
  useEffect(() => {
    if (fontError && __DEV__) console.warn('[reviewer] inspiration font not loaded');
  }, [fontError]);
  return { isReady: areLoaded || fontError !== null, quoteFamily: fontError ? font.title : FAMILIES.italic };
}
