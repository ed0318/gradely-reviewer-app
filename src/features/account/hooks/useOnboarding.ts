import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalQuery, useWhenChanged } from '@/lib/query';
import { ONBOARDING_SETTINGS_KEY, readLowPointsAlert } from '@/features/points/lowPointsQueries';
import { useAccount, useSignedInSession } from '@/state/AccountProvider';
import { useBackThroughSteps } from '@/state/useBackThroughSteps';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { signOutOfAccount } from '../actions';
import { markSetupJustFinished } from '@/features/inspiration/setupFinishedSignal';
import { startTourOnFreshPhone } from '@/features/tour/store';
import { hasApiErrorCode } from '@/api/errors';
import { describeAccountError } from '../describeAccountError';
import { describeMissingSetupFields } from '../describeMissingSetupFields';
import { finishOnboarding } from '../onboarding';
import { refreshAccountAfterLevelConflict } from '../refreshAfterLevelConflict';
import { deletePhotoFile, pickProfilePhoto, PhotoPermissionError, resolvePhotoUri, type PhotoSource } from '../profilePhoto';
import { logAction } from '@/devLog/actionLog';
import type { EducationLevel } from '@/api/educationLevel';

/** Who · Level · Alerts · First topic, as gradely-app's Who · Level · Year · Backup · First class. */
export const ONBOARDING_STEP_COUNT = 4;
export const DEFAULT_ALERT_POINTS = '20';

export function useOnboarding() {
  const { account, profile } = useSignedInSession();
  const { applyServerAccount } = useAccount();
  const isMountedRef = useIsMountedRef();
  // An account that has a name and city but no level (it signed up before levels) starts at the level step.
  const [step, setStep] = useState(() => (account.firstName && account.lastName && profile.placeCode && account.educationLevel === null ? 2 : 1));
  const [educationLevel, setEducationLevel] = useState<EducationLevel | null>(account.educationLevel ?? null);
  const [levelOtherText, setLevelOtherText] = useState(account.educationLevelOther ?? '');
  // Google, or Apple on a first sign-in, may already have given a name: start from it, still editable.
  const [firstName, setFirstName] = useState(account.firstName);
  const [lastName, setLastName] = useState(account.lastName);
  // The city the phone already has (an account sent back through setup), still changeable.
  const [placeCode, setPlaceCode] = useState<string | null>(profile.placeCode);
  // An account sent back through setup keeps the picture it has: shown here, changeable, and replaced only at Finish.
  const [photoPath, setPhotoPath] = useState<string | null>(profile.photoPath);
  const [isAlertOn, setIsAlertOn] = useState(true);
  const [alertPointsText, setAlertPointsText] = useState(DEFAULT_ALERT_POINTS);
  const [topicTitle, setTopicTitle] = useState('');
  const [topicSubject, setTopicSubject] = useState('');
  const [isFinishing, setIsFinishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // A picture picked here is a real file from the moment it is picked; until setup finishes nothing points at it,
  // so it goes if setup is left. The picture the account already had is not touched until Finish replaces it.
  const draftPhotoRef = useRef<string | null>(null);
  const isPhotoKeptRef = useRef(false);
  useEffect(
    () => () => {
      if (!isPhotoKeptRef.current) deletePhotoFile(draftPhotoRef.current);
    },
    [],
  );
  const isFinishingRef = useRef(false);

  // Setup starts from the phone's alert setting, so a tester sent back through it does not lose theirs.
  // Read once; it seeds the two fields when it arrives and never again, so nothing typed is overwritten.
  const { data: savedAlert } = useLocalQuery({ queryKey: ONBOARDING_SETTINGS_KEY, queryFn: readLowPointsAlert });
  useWhenChanged([savedAlert !== undefined], () => {
    if (!savedAlert) return;
    setIsAlertOn(savedAlert.isOn);
    setAlertPointsText(savedAlert.thresholdText);
  });

  const stepBack = useCallback(() => {
    logAction('Setup › Back');
    setStep((current) => Math.max(1, current - 1));
  }, []);
  useBackThroughSteps(step > 1, stepBack);

  const missingFieldsHint =
    step === 1
      ? describeMissingSetupFields({ firstName, lastName, placeCode })
      : step === 2 && (educationLevel === null || (educationLevel === 'other' && levelOtherText.trim() === ''))
        ? 'Pick what you are studying for to continue.'
        : null;
  const canContinue = missingFieldsHint === null;

  const choosePhoto = async (source: PhotoSource) => {
    try {
      const picked = await pickProfilePhoto(source);
      if (!picked) return;
      deletePhotoFile(draftPhotoRef.current);
      draftPhotoRef.current = picked;
      if (isMountedRef.current) setPhotoPath(picked);
    } catch (error) {
      Alert.alert('Profile picture', error instanceof PhotoPermissionError ? error.message : 'That photo could not be saved. Try another one.');
    }
  };

  const openPhotoMenu = () => {
    const buttons: Parameters<typeof Alert.alert>[2] = [
      { text: 'Take a photo', onPress: () => void choosePhoto('camera') },
      { text: 'Choose from gallery', onPress: () => void choosePhoto('library') },
    ];
    if (photoPath) {
      buttons.push({
        text: 'Remove photo',
        style: 'destructive',
        onPress: () => {
          deletePhotoFile(draftPhotoRef.current);
          draftPhotoRef.current = null;
          setPhotoPath(null);
        },
      });
    }
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Profile picture', undefined, buttons);
  };

  const finish = async (options: { skipTopic?: boolean } = {}) => {
    // One request however many taps: the button's busy state is not instant enough on its own.
    if (!placeCode || !educationLevel || isFinishingRef.current) return;
    isFinishingRef.current = true;
    logAction('Setup › Finish', { skippedTopic: options.skipTopic === true });
    setIsFinishing(true);
    setErrorMessage(null);
    try {
      const points = Number.parseInt(alertPointsText, 10);
      const user = await finishOnboarding({
        firstName,
        lastName,
        photoPath,
        previousPhotoPath: profile.photoPath,
        placeCode,
        educationLevel,
        educationLevelOther: educationLevel === 'other' ? levelOtherText.trim() : null,
        isLowPointsAlertOn: isAlertOn,
        lowPointsThresholdPoints: Number.isFinite(points) && points >= 0 ? points : Number(DEFAULT_ALERT_POINTS),
        firstTopic: !options.skipTopic && topicTitle.trim() ? { title: topicTitle, subjectLabel: topicSubject } : null,
      });
      isPhotoKeptRef.current = true;
      // The named account ends onboarding; the navigator moves to Home. The tour welcomes them there, so the daily inspiration skips this open.
      markSetupJustFinished();
      await applyServerAccount(user);
      // Setup is done: the tour's welcome card opens on Home.
      void startTourOnFreshPhone();
    } catch (error) {
      if (hasApiErrorCode(error, 'level_changed_elsewhere')) await refreshAccountAfterLevelConflict(applyServerAccount);
      if (isMountedRef.current) setErrorMessage(describeAccountError(error, 'Finishing setup needs a connection to save your name and city. Your answers are kept. Connect and try again.'));
    } finally {
      isFinishingRef.current = false;
      if (isMountedRef.current) setIsFinishing(false);
    }
  };

  /** Setup is not optional, so leaving it signs out; it asks first. */
  const cancelSetup = () =>
    Alert.alert('Leave setup?', 'You will be logged out, and what you have filled in here is not kept.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => void signOutOfAccount() },
    ]);

  return {
    step,
    email: account.email,
    canContinue,
    /** Why Next is off, for a screen reader; null when it is on. */
    missingFieldsHint,
    goNext: () => {
      if (step < ONBOARDING_STEP_COUNT) {
        logAction('Setup › Next', { step });
        setStep(step + 1);
      } else void finish();
    },
    goBack: step > 1 ? stepBack : cancelSetup,
    skipTopic: () => void finish({ skipTopic: true }),
    firstName,
    setFirstName,
    lastName,
    setLastName,
    placeCode,
    setPlaceCode,
    educationLevel,
    setEducationLevel,
    levelOtherText,
    setLevelOtherText,
    photoUri: resolvePhotoUri(photoPath),
    hasPhoto: photoPath !== null,
    openPhotoMenu,
    isAlertOn,
    toggleAlert: () => setIsAlertOn((isOn) => !isOn),
    alertPointsText,
    setAlertPointsText: (value: string) => setAlertPointsText(value.replace(/\D/g, '').slice(0, 4)),
    topicTitle,
    setTopicTitle,
    topicSubject,
    setTopicSubject,
    isFinishing,
    errorMessage,
  };
}
