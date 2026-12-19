import { useState } from 'react';
import { playNextFeedback } from '@/features/exams/nextFeedback';
import { saveNextVibrationChoice } from '@/features/preferences/preferenceActions';

/**
 * The setup step's Vibration switch. It starts Off on every setup run, whatever the phone has saved (the Settings
 * default is untouched), and turning it On gives the tap itself so the student can feel what they chose. Nothing is
 * saved until `saveChoice` at Finish, which never throws: a failed save is logged by the save and setup still ends.
 */
export function useOnboardingVibration() {
  const [isVibrationOn, setIsVibrationOn] = useState(false);

  const toggleVibration = () => {
    if (!isVibrationOn) playNextFeedback({ isNextVibrationOn: true, isNextSoundOn: false });
    setIsVibrationOn(!isVibrationOn);
  };

  const saveChoice = async (): Promise<void> => {
    try {
      await saveNextVibrationChoice(isVibrationOn);
    } catch (error) {
      console.warn('[reviewer] setup vibration choice not saved', error);
    }
  };

  return { isVibrationOn, toggleVibration, saveChoice };
}
