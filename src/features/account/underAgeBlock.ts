/**
 * "Not old enough" for the rest of this app session. In memory only (no SecureStore, AsyncStorage or SQLite): closing
 * the app forgets it, by Ed's decision of 16 Dec. While it is set, Create account, Google and Apple show the refusal
 * without asking for the age again.
 */
let isBlocked = false;

export const isUnderAgeBlocked = (): boolean => isBlocked;
export const blockUnderAge = (): void => {
  isBlocked = true;
};
/** For tests. */
export const clearUnderAgeBlock = (): void => {
  isBlocked = false;
};
