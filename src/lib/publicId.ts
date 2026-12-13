/**
 * The User ID: 7 characters from A-Z, a-z and 0-9, made by the server, never changed.
 * Capital and small letters are different (reviewer-api matches it exactly), so nothing
 * here changes case. Only the ends are trimmed.
 */
export const PUBLIC_ID_LENGTH = 7;

const PUBLIC_ID_PATTERN = /^[A-Za-z0-9]{7}$/;

const DIGIT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** What was typed or pasted, without the spaces and line breaks around it. */
export function normalizePublicIdText(text: string): string {
  return text.trim();
}

/** Exactly 7 letters and numbers, after trimming. */
export function isValidPublicId(text: string): boolean {
  return PUBLIC_ID_PATTERN.test(normalizePublicIdText(text));
}

/**
 * How a screen reader should say an ID, one character at a time with its case:
 * "aB3xK9q" is "small a, capital B, three, small x, capital K, nine, small q".
 * Anything else is read as it is, so a wrong value is still spoken.
 */
export function spellPublicIdForScreenReader(id: string): string {
  return Array.from(id)
    .map((character) => {
      if (/[a-z]/.test(character)) return `small ${character}`;
      if (/[A-Z]/.test(character)) return `capital ${character}`;
      if (/[0-9]/.test(character)) return DIGIT_WORDS[Number(character)];
      return character;
    })
    .join(', ');
}

/** "User ID: small a, capital B, …": the label wherever an ID shows. */
export const describeSpokenUserId = (id: string): string => `User ID: ${spellPublicIdForScreenReader(id)}`;
