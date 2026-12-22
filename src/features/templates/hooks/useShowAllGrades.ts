import { useCallback } from 'react';
import { AccessibilityInfo } from 'react-native';
import { router } from 'expo-router';
import { describeGradeShown } from '../templateImportWords';

/** "Show all grades" on a subject screen: drops its own `grade` param, so every set shows, and says so to a screen reader. The saved pick on the screen below is not touched. */
export function useShowAllGrades(): () => void {
  return useCallback(() => {
    router.setParams({ grade: undefined });
    AccessibilityInfo.announceForAccessibility(describeGradeShown(null));
  }, []);
}
