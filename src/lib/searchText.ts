/** A name as a search compares it: composed accents (so "é" typed one way finds "é" saved the other), lower case, no spaces round it. */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFC').toLocaleLowerCase().trim();
}
