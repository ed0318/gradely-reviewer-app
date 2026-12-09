import { Alert } from 'react-native';
import { dispatchTour } from './store';

/** Skipping asks first, and says where the tour can be taken again. An automatic tour is "skipped"; one from Settings is "stopped". */
export function confirmSkipTour(isAuto: boolean): void {
  const verb = isAuto ? 'Skip' : 'Stop';
  Alert.alert(
    `${verb} the tour?`,
    isAuto ? 'You can take it again from Settings → Take the tour.' : 'Settings → Take the tour runs it again.',
    [
      { text: 'Keep going', style: 'cancel' },
      { text: verb, style: 'destructive', onPress: () => dispatchTour({ type: 'skip' }) },
    ],
  );
}
