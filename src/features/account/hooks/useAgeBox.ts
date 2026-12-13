import { useCallback, useState } from 'react';

/**
 * The Create account tab's "I'm 16 or older" box. Unticked at first; never ticked for the person. The error line shows
 * only after a tap on Create account, Continue with Apple or Continue with Google while the box is empty, and goes
 * as soon as it is ticked.
 */
export function useAgeBox() {
  const [isTicked, setIsTicked] = useState(false);
  const [showsError, setShowsError] = useState(false);

  const toggle = useCallback(() => {
    setIsTicked((current) => !current);
    setShowsError(false);
  }, []);

  /** True when the box is ticked. Otherwise shows the error and returns false: nothing may be sent. */
  const requireTicked = useCallback(() => {
    if (!isTicked) setShowsError(true);
    return isTicked;
  }, [isTicked]);

  /** After a sign-in that worked: the box is not carried to the next person. */
  const clear = useCallback(() => {
    setIsTicked(false);
    setShowsError(false);
  }, []);

  return { isTicked, showsError, toggle, requireTicked, clear };
}
