import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { openReportAd } from '../openReportAd';

/** "Report this ad": opens the mail draft, and says whether it opened. The answer is dropped if the screen is gone by then. */
export function useReportAd() {
  const isMountedRef = useIsMountedRef();
  const [hasNoMailApp, setHasNoMailApp] = useState(false);

  const report = useCallback(async () => {
    const didOpen = await openReportAd((url) => Linking.openURL(url));
    if (isMountedRef.current) setHasNoMailApp(!didOpen);
  }, [isMountedRef]);

  return { hasNoMailApp, report };
}
