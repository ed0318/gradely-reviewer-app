import { useCallback, useEffect, useState } from 'react';
import { getAdsGateway } from '../getAdsGateway';

/** Shown when Google's form cannot open (no connection to Google, say). */
export const AD_PRIVACY_CHOICES_FAILED = 'Your ad choices could not open. Try again in a moment.';

/**
 * Settings' "Ad privacy choices" row: whether Google says it is required (the EEA and UK) and how to open the form.
 * Only reads what Google already knows on this phone (`getConsentInfo` is the SDK's local state, no network); nothing
 * is sent until a student asks for an ad. `open` says whether the form opened, so the screen can tell the person.
 */
export function useAdPrivacyChoices() {
  const [isRequired, setIsRequired] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    void getAdsGateway()
      .isPrivacyOptionsRequired()
      .then((required) => {
        if (isCurrent) setIsRequired(required);
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  const open = useCallback(async (): Promise<boolean> => {
    try {
      await getAdsGateway().showPrivacyOptions();
      return true;
    } catch (error) {
      console.warn('[reviewer] the ad privacy options form did not open', error);
      return false;
    }
  }, []);

  return { isRequired, open };
}
