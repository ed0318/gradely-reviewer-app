import { useEffect, useState } from 'react';
import { isAppleSignInAvailable } from '../socialSignIn';

/** Whether this phone can show "Continue with Apple" (asked once; nothing is set after unmount). */
export function useIsAppleAvailable(): boolean {
  const [isAvailable, setIsAvailable] = useState(false);
  useEffect(() => {
    let isMounted = true;
    void isAppleSignInAvailable().then((available) => {
      if (isMounted) setIsAvailable(available);
    });
    return () => {
      isMounted = false;
    };
  }, []);
  return isAvailable;
}
